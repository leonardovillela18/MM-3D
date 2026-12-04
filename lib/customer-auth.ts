import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { database } from "./database";

const derive = promisify(scrypt);
const cookieName = "mm3d_customer";
const days = 30 * 24 * 60 * 60;
type Customer = { id: string; name: string; email: string };
type Credential = Customer & { password: string };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

function findCustomer(email: string) {
  return database().prepare("SELECT * FROM customers WHERE email = ?").get(email) as Credential | undefined;
}

export async function currentCustomer() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return (database().prepare(`
    SELECT customers.id, customers.name, customers.email FROM customers
    JOIN customer_sessions ON customers.id = customer_sessions.customer_id
    WHERE token_hash = ? AND expires > ?
  `).get(digest(token), Date.now()) as Customer | undefined) ?? null;
}

async function startSession(customerId: string, secure: boolean) {
  const token = randomBytes(32).toString("hex");
  const db = database();
  const jar = await cookies();
  const previous = jar.get(cookieName)?.value;
  if (previous) db.prepare("DELETE FROM customer_sessions WHERE token_hash = ?").run(digest(previous));
  db.prepare("DELETE FROM customer_sessions WHERE expires <= ?").run(Date.now());
  db.prepare("INSERT INTO customer_sessions VALUES (?, ?, ?)").run(digest(token), customerId, Date.now() + days * 1000);
  jar.set(cookieName, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: days });
}

export async function registerCustomer(name: string, email: string, password: string, secure: boolean) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64)) as Buffer;
  const id = randomUUID();
  const result = database().prepare("INSERT OR IGNORE INTO customers VALUES (?, ?, ?, ?)")
    .run(id, email, name, `${salt}:${hash.toString("hex")}`);
  if (!result.changes) return false;
  await startSession(id, secure);
  return true;
}

export async function loginCustomer(email: string, password: string, secure: boolean) {
  const customer = findCustomer(email);
  const [salt, encoded] = customer?.password.split(":") ?? ["mm3d-fallback-salt"];
  const candidate = (await derive(password, salt, 64)) as Buffer;
  if (!customer || !encoded || !timingSafeEqual(candidate, Buffer.from(encoded, "hex"))) return false;
  await startSession(customer.id, secure);
  return true;
}

export async function logoutCustomer() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) database().prepare("DELETE FROM customer_sessions WHERE token_hash = ?").run(digest(token));
  jar.delete(cookieName);
}
