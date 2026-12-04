import { randomUUID } from "node:crypto";
import { database } from "./database";
import type { OrderLine, OrderStage, StoreOrder } from "./order-types";

type Row = Omit<StoreOrder, "items"> & { items: string };
const orderQuery = `
  SELECT orders.id, customer_name AS customerName, items, total, created_at AS createdAt,
    finished_at AS finishedAt, estimated_date AS estimatedDate,
    COALESCE(status, CASE WHEN finished_at IS NULL THEN 'pending' ELSE 'finished' END) AS status
  FROM orders LEFT JOIN order_tracking ON order_tracking.order_id = orders.id
`;
const orderFrom = (row: Row): StoreOrder => ({ ...row, items: JSON.parse(row.items) as OrderLine[] });

export async function recordOrder(key: string, name: string, customer: string | null, items: OrderLine[], total: number) {
  const db = await database();
  const [, result] = await db.batch([
    { sql: "INSERT OR IGNORE INTO orders VALUES (?, ?, ?, ?, ?, ?, NULL, ?)", args: [randomUUID(), customer, name, JSON.stringify(items), total, Date.now(), key] },
    { sql: `${orderQuery} WHERE request_key = ? AND customer_id IS ?`, args: [key, customer] },
  ], "write");
  return result.rows[0] ? orderFrom(result.rows[0] as unknown as Row) : null;
}

export async function getOrders(customer?: string) {
  const db = await database();
  const { rows } = customer
    ? await db.execute({ sql: `${orderQuery} WHERE customer_id = ? ORDER BY created_at DESC LIMIT 100`, args: [customer] })
    : await db.execute(`${orderQuery} ORDER BY created_at DESC LIMIT 100`);
  return (rows as unknown as Row[]).map(orderFrom);
}

export async function updateOrderStatus(id: string, status: OrderStage, estimatedDate: string | null) {
  const db = await database();
  const [result] = await db.batch([
    {
      sql: "UPDATE orders SET finished_at = CASE WHEN ? = 'finished' THEN COALESCE(finished_at, ?) ELSE NULL END WHERE id = ?",
      args: [status, Date.now(), id],
    },
    {
      sql: `INSERT INTO order_tracking (order_id, status, estimated_date)
        SELECT id, ?, ? FROM orders WHERE id = ?
        ON CONFLICT(order_id) DO UPDATE SET status = excluded.status, estimated_date = excluded.estimated_date`,
      args: [status, estimatedDate, id],
    },
  ], "write");
  return Boolean(result.rowsAffected);
}

export async function getOrderSnapshot() {
  return { orders: await getOrders(), now: Date.now() };
}
