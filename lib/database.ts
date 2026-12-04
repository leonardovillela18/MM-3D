import type { Client, InStatement } from "@libsql/client";
import { createClient as createRemoteClient } from "@libsql/client/web";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Product, ProductMedia } from "./catalog";
import { seedProducts } from "./seed";

type ProductRow = { data: string };
type MediaRow = { id: string; product_id: string; variant_id: string | null; type: ProductMedia["type"] };

const schema = `
      CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS media (
        id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id),
        variant_id TEXT, type TEXT NOT NULL, mime TEXT NOT NULL, content BLOB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS administrators (
        username TEXT PRIMARY KEY, password TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES administrators(username), expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS customer_sessions (
        token_hash TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, customer_id TEXT REFERENCES customers(id), customer_name TEXT NOT NULL,
        items TEXT NOT NULL, total INTEGER NOT NULL, created_at INTEGER NOT NULL,
        finished_at INTEGER, request_key TEXT NOT NULL UNIQUE
      );
      CREATE TABLE IF NOT EXISTS order_tracking (
        order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
        status TEXT NOT NULL CHECK(status IN ('pending', 'production', 'finished')),
        estimated_date TEXT
      );
      CREATE TABLE IF NOT EXISTS store_migrations (id TEXT PRIMARY KEY);
`;

let connection: Promise<Client> | undefined;

async function connect() {
  const remoteSetting = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  let local = false;
  let url: string;

  if (remoteSetting) {
    url = remoteSetting.replace(/^libsql:/, "https:");
    if (!authToken || (process.env.VERCEL === "1" && new URL(url).protocol !== "https:")) {
      throw new Error("Configure uma URL HTTPS do Turso e o token do banco.");
    }
  } else {
    if (process.env.VERCEL === "1" || authToken) {
      throw new Error("Configure TURSO_DATABASE_URL e TURSO_AUTH_TOKEN para usar o banco remoto.");
    }
    local = true;
    const filename = resolve(/* turbopackIgnore: true */ process.env.STORE_DATABASE_PATH || ".store/catalog.sqlite");
    mkdirSync(dirname(filename), { recursive: true });
    url = pathToFileURL(filename).href;
  }

  const db = local ? (await import("@libsql/client")).createClient({ url }) : createRemoteClient({ url, authToken });
  try {
    if (local) {
      await db.execute("PRAGMA busy_timeout = 5000");
      await db.execute("PRAGMA journal_mode = WAL");
      await db.execute("PRAGMA foreign_keys = ON");
    }

    const statements: InStatement[] = schema.split(";").map(sql => sql.trim()).filter(Boolean);
    for (const product of seedProducts) {
      statements.push({
        sql: "INSERT OR IGNORE INTO products (id, data) VALUES (?, ?)",
        args: [product.id, JSON.stringify(product)],
      });
    }

    const migration = "catalog-colors-2026";
    for (const seed of seedProducts.filter(item => item.id === "leao" || item.id === "organizador")) {
      for (const variant of seed.variants) {
        statements.push({
          sql: `UPDATE products SET data = json_insert(data, '$.variants[#]', json(?))
            WHERE id = ? AND NOT EXISTS (SELECT 1 FROM store_migrations WHERE id = ?)
            AND NOT EXISTS (SELECT 1 FROM json_each(products.data, '$.variants') WHERE json_extract(value, '$.id') = ?)`,
          args: [JSON.stringify(variant), seed.id, migration, variant.id],
        });
      }
    }
    statements.push({ sql: "INSERT OR IGNORE INTO store_migrations VALUES (?)", args: [migration] });
    await db.batch(statements, "write");
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function database() {
  connection ??= connect().catch(error => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export async function listProducts(): Promise<Product[]> {
  const db = await database();
  const [productResult, mediaResult] = await db.batch([
    "SELECT data FROM products ORDER BY rowid",
    "SELECT id, product_id, variant_id, type FROM media ORDER BY rowid DESC",
  ], "read");
  const rows = productResult.rows as unknown as ProductRow[];
  const media = mediaResult.rows as unknown as MediaRow[];
  return rows.map(row => {
    const product = JSON.parse(row.data) as Omit<Product, "media">;
    return {
      ...product,
      media: media.filter(item => item.product_id === product.id).map(item => ({
        id: item.id, type: item.type, variantId: item.variant_id, url: `/midia/${item.id}`,
      })),
    };
  });
}

function mediaInsert(productId: string, variantId: string | null, mime: string, content: Uint8Array): InStatement {
  return {
    sql: "INSERT INTO media VALUES (?, ?, ?, ?, ?, ?)",
    args: [randomUUID(), productId, variantId, mime.startsWith("image/") ? "image" : "video", mime, Uint8Array.from(content).buffer],
  };
}

export async function addMedia(productId: string, variantId: string | null, mime: string, content: Uint8Array) {
  const db = await database();
  await db.execute(mediaInsert(productId, variantId, mime, content));
}

export async function removeMedia(productId: string, id: string) {
  const db = await database();
  await db.execute({ sql: "DELETE FROM media WHERE id = ? AND product_id = ?", args: [id, productId] });
}

export async function getMedia(id: string) {
  const db = await database();
  const { rows } = await db.execute({ sql: "SELECT mime, content FROM media WHERE id = ?", args: [id] });
  if (!rows[0]) return null;
  return { mime: rows[0].mime as string, content: new Uint8Array(rows[0].content as ArrayBuffer) };
}

export async function saveProduct(product: Omit<Product, "media">, cover?: { mime: string; content: Uint8Array }) {
  const statements: InStatement[] = [{
    sql: `INSERT INTO products (id, data) VALUES (?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
    args: [product.id, JSON.stringify(product)],
  }];
  if (cover) statements.push(mediaInsert(product.id, product.variants[0].id, cover.mime, cover.content));
  const db = await database();
  await db.batch(statements, "write");
}
