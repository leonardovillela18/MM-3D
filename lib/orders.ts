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

export function recordOrder(key: string, name: string, customer: string | null, items: OrderLine[], total: number) {
  const db = database();
  db.prepare("INSERT OR IGNORE INTO orders VALUES (?, ?, ?, ?, ?, ?, NULL, ?)")
    .run(randomUUID(), customer, name, JSON.stringify(items), total, Date.now(), key);
  const row = db.prepare(`${orderQuery} WHERE request_key = ?`).get(key) as Row;
  return orderFrom(row);
}

export function getOrders(customer?: string) {
  const db = database();
  const rows = customer
    ? db.prepare(`${orderQuery} WHERE customer_id = ? ORDER BY created_at DESC LIMIT 100`).all(customer)
    : db.prepare(`${orderQuery} ORDER BY created_at DESC LIMIT 100`).all();
  return (rows as Row[]).map(orderFrom);
}

export function updateOrderStatus(id: string, status: OrderStage, estimatedDate: string | null) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = db.prepare(`
      UPDATE orders SET finished_at = CASE WHEN ? = 'finished' THEN COALESCE(finished_at, ?) ELSE NULL END WHERE id = ?
    `).run(status, Date.now(), id);
    if (result.changes) {
      db.prepare(`
        INSERT INTO order_tracking VALUES (?, ?, ?)
        ON CONFLICT(order_id) DO UPDATE SET status = excluded.status, estimated_date = excluded.estimated_date
      `).run(id, status, estimatedDate);
    }
    db.exec("COMMIT");
    return Boolean(result.changes);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function getOrderSnapshot() {
  return { orders: getOrders(), now: Date.now() };
}
