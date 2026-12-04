import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import type { InStatement } from "@libsql/client";
import { database } from "./database";

const derive = promisify(scrypt);
const cookieName = "mm3d_customer";
const days = 30 * 24 * 60 * 60;
type Customer = { id: string; name: string; email: string };
type Credential = Customer & { password: string };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

async function findCustomer(email: string) {
  const db = await database();
  const { rows } = await db.execute({ sql: "SELECT * FROM customers WHERE email = ?", args: [email] });
  return rows[0] as unknown as Credential | undefined;
}

export async function currentCustomer() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const db = await database();
  const { rows } = await db.execute({
    sql: `SELECT customers.id, customers.name, customers.email FROM customers
      JOIN customer_sessions ON customers.id = customer_sessions.customer_id
      WHERE token_hash = ? AND expires > ?`,
    args: [digest(token), Date.now()],
  });
  return (rows[0] as unknown as Customer | undefined) ?? null;
}

async function startSession(customerId: string, secure: boolean) {
  const token = randomBytes(32).toString("hex");
  const db = await database();
  const jar = await cookies();
  const previous = jar.get(cookieName)?.value;
  const now = Date.now();
  const statements: InStatement[] = [
    { sql: "DELETE FROM customer_sessions WHERE expires <= ?", args: [now] },
    { sql: "INSERT INTO customer_sessions VALUES (?, ?, ?)", args: [digest(token), customerId, now + days * 1000] },
  ];
  if (previous) statements.unshift({ sql: "DELETE FROM customer_sessions WHERE token_hash = ?", args: [digest(previous)] });
  await db.batch(statements, "write");
  jar.set(cookieName, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: days });
}

export async function registerCustomer(name: string, email: string, password: string, secure: boolean) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64)) as Buffer;
  const id = randomUUID();
  const db = await database();
  const result = await db.execute({ sql: "INSERT OR IGNORE INTO customers VALUES (?, ?, ?, ?)", args: [id, email, name, `${salt}:${hash.toString("hex")}`] });
  if (!result.rowsAffected) return false;
  await startSession(id, secure);
  return true;
}

export async function loginCustomer(email: string, password: string, secure: boolean) {
  const customer = await findCustomer(email);
  const [salt, encoded] = customer?.password.split(":") ?? ["mm3d-fallback-salt"];
  const candidate = (await derive(password, salt, 64)) as Buffer;
  if (!customer || !encoded || !timingSafeEqual(candidate, Buffer.from(encoded, "hex"))) return false;
  await startSession(customer.id, secure);
  return true;
}

export async function logoutCustomer() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await (await database()).execute({ sql: "DELETE FROM customer_sessions WHERE token_hash = ?", args: [digest(token)] });
  jar.delete(cookieName);
}
