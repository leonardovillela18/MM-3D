import { boundedRequest } from "../../../lib/bounded-request";
import { loginCustomer, logoutCustomer, registerCustomer } from "../../../lib/customer-auth";
import { sameOrigin } from "../../../lib/request-origin";

const attempts: number[] = [];

function redirect(destination: string) {
  return new Response(null, { status: 303, headers: { Location: destination } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response("Origem inválida.", { status: 403 });
  const body = await boundedRequest(request, 4096).catch(() => null);
  const form = await body?.formData().catch(() => null);
  if (!form) return new Response("Formulário inválido.", { status: 400 });
  const action = form.get("action");
  const cart = form.get("next") === "/carrinho";
  const status = (code: string) => redirect(`/conta?status=${code}${cart ? "&next=carrinho" : ""}${action === "register" ? "&mode=cadastro" : ""}`);

  if (action === "logout") {
    await logoutCustomer();
    return redirect("/conta");
  }
  if (action !== "login" && action !== "register") return status("invalido");

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 8 || password.length > 128 ||
      (action === "register" && (name.length < 2 || name.length > 80))) return status("invalido");

  const now = Date.now();
  while (attempts.length && attempts[0] < now - 60_000) attempts.shift();
  if (attempts.length >= 30) return status("limite");
  attempts.push(now);
  const secure = request.headers.get("origin")!.startsWith("https:");
  const success = action === "register"
    ? await registerCustomer(name, email, password, secure)
    : await loginCustomer(email, password, secure);
  return success ? redirect(cart ? "/carrinho" : "/conta") : status(action === "register" ? "cadastro" : "senha");
}

