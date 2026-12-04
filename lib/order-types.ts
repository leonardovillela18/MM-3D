export type OrderLine = {
  productId: string; variantId: string; product: string; color: string; quantity: number; cents: number;
};

export const orderStages = { pending: "Pendente", production: "Em produção", finished: "Finalizado" } as const;
export type OrderStage = keyof typeof orderStages;

export type StoreOrder = {
  id: string; customerName: string; items: OrderLine[]; total: number; createdAt: number; finishedAt: number | null;
  status: OrderStage; estimatedDate: string | null;
};

const readyDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", dateStyle: "short" });
export const formatEstimate = (date: string) => readyDate.format(new Date(`${date}T00:00:00Z`));
