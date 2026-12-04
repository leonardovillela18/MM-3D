import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Product, ProductMedia } from "./catalog";
import { seedProducts } from "./seed";

type ProductRow = { data: string };
type MediaRow = { id: string; product_id: string; variant_id: string | null; type: ProductMedia["type"] };

let connection: DatabaseSync | undefined;

export function database() {
  if (connection) return connection;
  const filename = process.env.STORE_DATABASE_PATH || join(process.cwd(), ".store", "catalog.sqlite");
  mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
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
      BEGIN IMMEDIATE;
    `);
    const insert = db.prepare("INSERT OR IGNORE INTO products (id, data) VALUES (?, ?)");
    for (const product of seedProducts) insert.run(product.id, JSON.stringify(product));
    const migration = db.prepare("INSERT OR IGNORE INTO store_migrations VALUES (?)").run("catalog-colors-2026");
    if (migration.changes) {
      const find = db.prepare("SELECT data FROM products WHERE id = ?");
      const update = db.prepare("UPDATE products SET data = ? WHERE id = ?");
      for (const seed of seedProducts.filter(item => item.id === "leao" || item.id === "organizador")) {
        const row = find.get(seed.id) as ProductRow;
        const product = JSON.parse(row.data) as Omit<Product, "media">;
        const added = seed.variants.filter(variant => !product.variants.some(existing => existing.id === variant.id));
        update.run(JSON.stringify({ ...product, variants: [...product.variants, ...added] }), product.id);
      }
    }
    db.exec("COMMIT");
  } catch (error) {
    db.close();
    throw error;
  }
  connection = db;
  return db;
}

export function listProducts(): Product[] {
  const db = database();
  const rows = db.prepare("SELECT data FROM products ORDER BY rowid").all() as ProductRow[];
  const media = db.prepare("SELECT id, product_id, variant_id, type FROM media ORDER BY rowid DESC").all() as MediaRow[];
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

export function addMedia(productId: string, variantId: string | null, mime: string, content: Uint8Array) {
  database().prepare("INSERT INTO media VALUES (?, ?, ?, ?, ?, ?)")
    .run(randomUUID(), productId, variantId, mime.startsWith("image/") ? "image" : "video", mime, content);
}

export function removeMedia(productId: string, id: string) {
  database().prepare("DELETE FROM media WHERE id = ? AND product_id = ?").run(id, productId);
}

export function getMedia(id: string) {
  return database().prepare("SELECT mime, content FROM media WHERE id = ?").get(id) as
    { mime: string; content: Uint8Array } | undefined;
}

export function saveProduct(product: Omit<Product, "media">, cover?: { mime: string; content: Uint8Array }) {
  const db = database();
  const save = () => db.prepare(`
    INSERT INTO products (id, data) VALUES (?, ?)
    ON CONFLICT(id) DO UPDATE SET data = excluded.data
  `).run(product.id, JSON.stringify(product));

  if (!cover) {
    save();
    return;
  }

  db.exec("BEGIN IMMEDIATE");
  try {
    save();
    addMedia(product.id, product.variants[0].id, cover.mime, cover.content);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
