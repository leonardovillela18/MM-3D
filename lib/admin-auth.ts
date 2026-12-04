import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { database } from "./database";

const derive = promisify(scrypt);
const cookieName = "mm3d_admin";
const maxAge = 8 * 60 * 60;
const recovery = "recuperacao";
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export type Administrator = { username: string; active: number };

function recoveryConfigured() {
  return (process.env.ADMIN_PASSWORD?.length ?? 0) >= 12 && (process.env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32;
}

export function listAdmins() {
  return database().prepare("SELECT username, active FROM administrators ORDER BY username").all() as Administrator[];
}

export function adminConfigured() {
  return recoveryConfigured() || listAdmins().some(admin => admin.active);
}

function equal(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function sign(value: string) {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET!)
    .update(process.env.ADMIN_PASSWORD!).update("\0").update(value).digest("hex");
}

export async function currentAdmin() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;

  if (/^[a-f0-9]{64}$/.test(token)) {
    const admin = database().prepare(`
      SELECT administrators.username FROM administrators
      JOIN admin_sessions ON admin_sessions.username = administrators.username
      WHERE token_hash = ? AND expires > ? AND administrators.active = 1
    `).get(digest(token), Date.now()) as { username: string } | undefined;
    return admin ?? null;
  }

  if (!recoveryConfigured()) return null;
  const [expires, nonce, signature, extra] = token.split(".");
  if (!expires || !nonce || !signature || extra || !/^\d+$/.test(expires) || Number(expires) <= Date.now()) return null;
  return equal(sign(`${expires}.${nonce}`), signature) ? { username: recovery } : null;
}

export async function isAdmin() {
  return Boolean(await currentAdmin());
}

export async function loginAdmin(username: string, password: string, secure: boolean) {
  if (password.length < 8 || password.length > 128) return false;
  const jar = await cookies();
  let token: string;
  const db = database();
  if (username === recovery && recoveryConfigured()) {
    if (!equal(process.env.ADMIN_PASSWORD!, password)) return false;
    const value = `${Date.now() + maxAge * 1000}.${randomBytes(16).toString("hex")}`;
    token = `${value}.${sign(value)}`;
  } else {
    const admin = db.prepare("SELECT password, active FROM administrators WHERE username = ?")
      .get(username) as { password: string; active: number } | undefined;
    const [salt, encoded] = admin?.password.split(":") ?? ["mm3d-admin-fallback"];
    const candidate = (await derive(password, salt, 64)) as Buffer;
    const reference = Buffer.from(encoded ?? "", "hex");
    if (!admin?.active || reference.length !== candidate.length || !timingSafeEqual(candidate, reference)) return false;
    token = randomBytes(32).toString("hex");
    db.prepare("DELETE FROM admin_sessions WHERE expires <= ?").run(Date.now());
    const session = db.prepare(`
      INSERT INTO admin_sessions (token_hash, username, expires)
      SELECT ?, username, ? FROM administrators WHERE username = ? AND active = 1 AND password = ?
    `).run(digest(token), Date.now() + maxAge * 1000, username, admin.password);
    if (!session.changes) return false;
  }

  const previous = jar.get(cookieName)?.value;
  if (previous) db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(digest(previous));
  jar.set(cookieName, token, { httpOnly: true, secure, sameSite: "strict", path: "/", maxAge });
  return true;
}

export async function logoutAdmin() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) database().prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(digest(token));
  jar.delete(cookieName);
}

function validUsername(username: string) {
  return username !== recovery && /^[a-z0-9][a-z0-9._-]{2,31}$/.test(username);
}

export async function saveAdministrator(action: string, actor: string, username: string, password: string) {
  if (!validUsername(username)) return "admin-dados";
  const db = database();

  if (action === "admin-enable") {
    const result = db.prepare("UPDATE administrators SET active = 1 WHERE username = ?").run(username);
    return result.changes ? "admin-status" : "admin-dados";
  }

  if (action === "admin-disable") {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = db.prepare(`
        UPDATE administrators SET active = 0 WHERE username = ? AND username <> ?
        AND (active = 0 OR (SELECT count(*) FROM administrators WHERE active = 1) > 1)
      `).run(username, actor);
      if (result.changes) db.prepare("DELETE FROM admin_sessions WHERE username = ?").run(username);
      db.exec("COMMIT");
      return result.changes ? "admin-status" : "admin-protegido";
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  if (password.length < 8 || password.length > 128) return "admin-dados";
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64)) as Buffer;
  const encoded = `${salt}:${hash.toString("hex")}`;
  if (action === "admin-create") {
    const result = db.prepare("INSERT OR IGNORE INTO administrators (username, password) VALUES (?, ?)").run(username, encoded);
    return result.changes ? "admin-criado" : "admin-existe";
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    const result = db.prepare("UPDATE administrators SET password = ? WHERE username = ?").run(encoded, username);
    db.prepare("DELETE FROM admin_sessions WHERE username = ?").run(username);
    db.exec("COMMIT");
    return result.changes ? "admin-senha" : "admin-dados";
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}



