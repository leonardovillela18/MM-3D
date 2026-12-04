import { currentAdmin, loginAdmin, logoutAdmin, saveAdministrator } from "../../../lib/admin-auth";
import { boundedRequest } from "../../../lib/bounded-request";
import { randomUUID } from "node:crypto";
import { addMedia, listProducts, removeMedia, saveProduct } from "../../../lib/database";
import { categories, normalize, type Variant } from "../../../lib/catalog";
import { sameOrigin } from "../../../lib/request-origin";

import { maxUploadBytes as maxFileSize } from "../../../lib/upload-limits";
const jpeg = [255, 216, 255];
const png = [137, 80, 78, 71, 13, 10, 26, 10];
const webm = [26, 69, 223, 163];
const loginAttempts: number[] = [];

function mimeOf(bytes: Uint8Array) {
  const starts = (pattern: number[]) => pattern.every((value, index) => bytes[index] === value);
  const text = (from: number, to: number) => Buffer.from(bytes.subarray(from, to)).toString("ascii");
  if (starts(jpeg)) return "image/jpeg";
  if (starts(png)) return "image/png";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  if (text(4, 8) === "ftyp" && bytes.length > 16) return "video/mp4";
  if (starts(webm) && text(0, 256).includes("webm")) return "video/webm";
}

function redirect(status = "") {
  return new Response(null, { status: 303, headers: { Location: status ? `/admin?status=${status}` : "/admin" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response("Origem inválida.", { status: 403 });
  const origin = request.headers.get("origin")!;
  function productResult(status: string, ok = false) {
    return request.headers.get("accept") === "application/json"
      ? Response.json({ status }, { status: ok ? 200 : 400 })
      : redirect(status);
  }
  const actor = await currentAdmin();
  const body = await boundedRequest(request, actor ? maxFileSize + 65536 : 4096).catch(() => null);
  if (!body) return new Response("Formulário excede o limite.", { status: 413 });
  const form = await body.formData().catch(() => null);
  if (!form) return new Response("Formulário inválido.", { status: 400 });

  const action = form.get("action");
  if (action === "login") {
    const password = form.get("password");
    const username = String(form.get("username") ?? "").trim().toLowerCase();
    const now = Date.now();
    while (loginAttempts.length && loginAttempts[0] < now - 60_000) loginAttempts.shift();
    if (loginAttempts.length >= 12) return redirect("limite");
    loginAttempts.push(now);
    const ok = typeof password === "string" && await loginAdmin(username, password, origin.startsWith("https:"));
    if (ok) loginAttempts.length = 0;
    return ok ? new Response(null, { status: 303, headers: { Location: "/" } }) : redirect("senha");
  }

  if (!actor) return new Response("Acesso restrito.", { status: 401 });
  if (action === "logout") {
    await logoutAdmin();
    return redirect();
  }

  if (action === "admin-create" || action === "admin-password" || action === "admin-enable" || action === "admin-disable") {
    const username = String(form.get("username") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const status = await saveAdministrator(action, actor.username, username, password);
    return new Response(null, { status: 303, headers: { Location: `/admin?aba=usuarios&status=${status}` } });
  }

  const productId = form.get("product");
  const product = productId ? (await listProducts()).find(item => item.id === productId) : undefined;
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const slug = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 65);
  function newVariant(): Variant | null {
    const name = field("colorName");
    const color = field("hex");
    if (!name || name.length > 40 || !/^#[a-f0-9]{6}$/i.test(color)) return null;
    return { id: slug(name) || randomUUID(), name, color, image: "/images/brand.png" };
  }

  if (action === "save-product") {
    const name = field("name");
    const category = field("category");
    const description = field("description");
    const dimensions = field("dimensions");
    const grams = Number(field("grams"));
    const material = field("material");
    const price = field("price");
    const cents = Math.round(Number(price) * 100);
    if ((productId && !product) || name.length < 2 || name.length > 100 ||
        !categories.some(entry => entry.id === category) ||
        !/^\d+(\.\d{1,2})?$/.test(price) || cents < 1 || cents > 10_000_000 ||
        !Number.isSafeInteger(grams) || grams < 1 || grams > 100_000 ||
        !description || description.length > 1400 || !dimensions || dimensions.length > 80 ||
        !material || material.length > 80) return productResult("dados");
    const variant = product ? null : newVariant();
    if (!product && !variant) return productResult("dados");
    const id = product?.id ?? `${slug(name) || "produto"}-${randomUUID().slice(0, 8)}`;
    const file = form.get("cover");
    let cover: { mime: string; content: Uint8Array } | undefined;
    if (file instanceof File && file.size) {
      if (file.size > maxFileSize) return productResult("invalido");
      const content = new Uint8Array(await file.arrayBuffer());
      const mime = mimeOf(content);
      if (!mime?.startsWith("image/")) return productResult("invalido");
      cover = { mime, content };
    }
    await saveProduct({ id, name, cents, category, description, dimensions, grams, material, variants: product?.variants ?? [variant!] }, cover);
    return productResult("produto-salvo", true);
  }

  if (!product) return productResult("invalido");

  if (action === "new-variant") {
    const variant = newVariant();
    if (!variant || product.variants.length >= 20 || product.variants.some(entry => entry.id === variant.id)) return productResult("dados");
    const { id, name, cents, category, description, dimensions, grams, material, variants } = product;
    await saveProduct({ id, name, cents, category, description, dimensions, grams, material, variants: [...variants, variant] });
    return productResult("cor-adicionada", true);
  }
  if (action === "remove") {
    const id = form.get("media");
    if (typeof id !== "string") return productResult("invalido");
    await removeMedia(product.id, id);
    return productResult("removido", true);
  }

  if (action !== "upload") return productResult("invalido");
  const file = form.get("file");
  const variantId = form.get("variant");
  if (!(file instanceof File) || !file.size || file.size > maxFileSize || typeof variantId !== "string" ||
      (variantId && !product.variants.some(variant => variant.id === variantId))) return productResult("invalido");

  const content = new Uint8Array(await file.arrayBuffer());
  const mime = mimeOf(content);
  if (!mime) return productResult("invalido");

  await addMedia(product.id, variantId || null, mime, content);
  return productResult("salvo", true);
}
