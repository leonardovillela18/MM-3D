import { isAdmin } from "../../../../lib/admin-auth";
import { boundedRequest } from "../../../../lib/bounded-request";
import { getOrderSnapshot, updateOrderStatus } from "../../../../lib/orders";
import { orderStages, type OrderStage } from "../../../../lib/order-types";
import { sameOrigin } from "../../../../lib/request-origin";

const headers = { "Cache-Control": "private, no-store" };

function validDate(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export async function GET() {
  if (!await isAdmin()) return Response.json({ error: "Acesso restrito." }, { status: 401, headers });
  return Response.json(await getOrderSnapshot(), { headers });
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || !await isAdmin()) return Response.json({ error: "Acesso restrito." }, { status: 403, headers });
  const body = await boundedRequest(request, 2048).catch(() => null);
  const payload = await body?.json().catch(() => null);
  const { id, status, estimatedDate } = payload ?? {};
  if (typeof id !== "string" || typeof status !== "string" || !Object.hasOwn(orderStages, status) ||
      (estimatedDate !== null && !validDate(estimatedDate))) {
    return Response.json({ error: "Selecione uma etapa válida e confira a data." }, { status: 400, headers });
  }
  if (status === "production" && !estimatedDate) {
    return Response.json({ error: "Informe a previsão de conclusão ao iniciar a produção." }, { status: 400, headers });
  }
  if (!await updateOrderStatus(id, status as OrderStage, estimatedDate)) {
    return Response.json({ error: "Pedido não encontrado." }, { status: 404, headers });
  }
  return Response.json(await getOrderSnapshot(), { headers });
}
