import { boundedRequest } from "../../../lib/bounded-request";
import { listProducts } from "../../../lib/database";
import { currentCustomer } from "../../../lib/customer-auth";
import { money } from "../../../lib/catalog";
import { recordOrder } from "../../../lib/orders";
import type { OrderLine } from "../../../lib/order-types";
import { sameOrigin } from "../../../lib/request-origin";
import { whatsappMessage } from "../../../lib/store";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Origem inválida." }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Formato inválido." }, { status: 415 });
  }
  const payload = await boundedRequest(request, 16_384).catch(() => null);
  const body = await payload?.json().catch(() => null);
  const customer = await currentCustomer();
  const name = customer?.name ?? (typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "");
  if (name.length < 2 || name.length > 80) {
    return Response.json({ error: "Informe seu nome para continuar." }, { status: 400 });
  }
  if (typeof body?.key !== "string" || !/^[a-f\d-]{36}$/i.test(body.key) ||
      !Array.isArray(body.items) || !body.items.length || body.items.length > 30) {
    return Response.json({ error: "Confira os itens do carrinho. Cada pedido aceita até 30 combinações de produto e cor." }, { status: 400 });
  }

  const catalog = await listProducts();
  const seen = new Set<string>();
  const items: OrderLine[] = [];
  let total = 0;
  for (const line of body.items) {
    const product = catalog.find(entry => entry.id === line?.productId);
    const variant = product?.variants.find(entry => entry.id === line?.variantId);
    const quantity = line?.quantity;
    const key = `${line?.productId}:${line?.variantId}`;
    if (!product || !variant || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99 || seen.has(key)) {
      return Response.json({ error: "Um item mudou no catálogo. Atualize o carrinho e tente novamente." }, { status: 409 });
    }
    seen.add(key);
    items.push({ productId: product.id, variantId: variant.id, product: product.name, color: variant.name, quantity, cents: product.cents });
    total += product.cents * quantity;
  }

    const order = await recordOrder(body.key, name, customer?.id ?? null, items, total);
  if (!order) return Response.json({ error: "Não foi possível confirmar este pedido." }, { status: 409 });
  const code = order.id.slice(0, 8).toUpperCase();
  const message = [
    `Olá, MM Impressão 3D! Meu nome é ${order.customerName} e gostaria de confirmar o pedido #${code}.`,
    "",
    ...order.items.map(line => `• ${line.quantity} × ${line.product} (${line.color}) — ${money.format(line.cents / 100)} por unidade | Subtotal: ${money.format(line.cents * line.quantity / 100)}`),
    "",
    `Total dos produtos: ${money.format(order.total / 100)}.`,
    "Podem me informar o prazo, as opções de entrega e as formas de pagamento? Obrigado!",
  ].join("\n");

  return Response.json({ url: whatsappMessage(message), code }, { status: 201 });
}
