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

export async function listAdmins() {
  const { rows } = await (await database()).execute("SELECT username, active FROM administrators ORDER BY username");
  return rows as unknown as Administrator[];
}

export async function adminConfigured() {
  return recoveryConfigured() || (await listAdmins()).some(admin => admin.active);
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
    const db = await database();
    const { rows } = await db.execute({
      sql: `SELECT administrators.username FROM administrators
        JOIN admin_sessions ON admin_sessions.username = administrators.username
        WHERE token_hash = ? AND expires > ? AND administrators.active = 1`,
      args: [digest(token), Date.now()],
    });
    return (rows[0] as unknown as { username: string } | undefined) ?? null;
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
  const db = await database();
  if (username === recovery && recoveryConfigured()) {
    if (!equal(process.env.ADMIN_PASSWORD!, password)) return false;
    const value = `${Date.now() + maxAge * 1000}.${randomBytes(16).toString("hex")}`;
    token = `${value}.${sign(value)}`;
  } else {
    const { rows } = await db.execute({ sql: "SELECT password, active FROM administrators WHERE username = ?", args: [username] });
    const admin = rows[0] as unknown as { password: string; active: number } | undefined;
    const [salt, encoded] = admin?.password.split(":") ?? ["mm3d-admin-fallback"];
    const candidate = (await derive(password, salt, 64)) as Buffer;
    const reference = Buffer.from(encoded ?? "", "hex");
    if (!admin?.active || reference.length !== candidate.length || !timingSafeEqual(candidate, reference)) return false;
    token = randomBytes(32).toString("hex");
    const now = Date.now();
    const [, session] = await db.batch([
      { sql: "DELETE FROM admin_sessions WHERE expires <= ?", args: [now] },
      {
        sql: `INSERT INTO admin_sessions (token_hash, username, expires)
          SELECT ?, username, ? FROM administrators WHERE username = ? AND active = 1 AND password = ?`,
        args: [digest(token), now + maxAge * 1000, username, admin.password],
      },
    ], "write");
    if (!session.rowsAffected) return false;
  }

  const previous = jar.get(cookieName)?.value;
  if (previous) await db.execute({ sql: "DELETE FROM admin_sessions WHERE token_hash = ?", args: [digest(previous)] });
  jar.set(cookieName, token, { httpOnly: true, secure, sameSite: "strict", path: "/", maxAge });
  return true;
}

export async function logoutAdmin() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await (await database()).execute({ sql: "DELETE FROM admin_sessions WHERE token_hash = ?", args: [digest(token)] });
  jar.delete(cookieName);
}

function validUsername(username: string) {
  return username !== recovery && /^[a-z0-9][a-z0-9._-]{2,31}$/.test(username);
}

export async function saveAdministrator(action: string, actor: string, username: string, password: string) {
  if (!validUsername(username)) return "admin-dados";
  const db = await database();

  if (action === "admin-enable") {
    const result = await db.execute({ sql: "UPDATE administrators SET active = 1 WHERE username = ?", args: [username] });
    return result.rowsAffected ? "admin-status" : "admin-dados";
  }

  if (action === "admin-disable") {
    const [result] = await db.batch([
      {
        sql: `UPDATE administrators SET active = 0 WHERE username = ? AND username <> ?
          AND (active = 0 OR (SELECT count(*) FROM administrators WHERE active = 1) > 1)`,
        args: [username, actor],
      },
      {
        sql: `DELETE FROM admin_sessions WHERE username = ?
          AND EXISTS (SELECT 1 FROM administrators WHERE username = ? AND active = 0)`,
        args: [username, username],
      },
    ], "write");
    return result.rowsAffected ? "admin-status" : "admin-protegido";
  }
  if (password.length < 8 || password.length > 128) return "admin-dados";
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64)) as Buffer;
  const encoded = `${salt}:${hash.toString("hex")}`;
  if (action === "admin-create") {
    const result = await db.execute({ sql: "INSERT OR IGNORE INTO administrators (username, password) VALUES (?, ?)", args: [username, encoded] });
    return result.rowsAffected ? "admin-criado" : "admin-existe";
  }

  const [result] = await db.batch([
    { sql: "UPDATE administrators SET password = ? WHERE username = ?", args: [encoded, username] },
    { sql: "DELETE FROM admin_sessions WHERE username = ?", args: [username] },
  ], "write");
  return result.rowsAffected ? "admin-senha" : "admin-dados";
}
