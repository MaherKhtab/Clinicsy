import fs from "node:fs";
import path from "node:path";
import type { Database } from "./driver";

const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");

/** Applies db/migrations/*.sql in lexical order, once each, recorded in _migrations. */
export async function runMigrations(database: Database, log: (m: string) => void = () => {}) {
  await assertUtf8(database);
  await database.execScript(
    `CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());`,
  );
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  const { sql } = await import("drizzle-orm");
  const res = await database.db.execute(sql`SELECT name FROM _migrations`);
  const applied = new Set(rowsOf<{ name: string }>(res).map((r) => r.name));
  for (const file of files) {
    if (applied.has(file)) continue;
    const body = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    const safeName = file.replace(/'/g, "''");
    await database.execScript(`BEGIN;\n${body}\nINSERT INTO _migrations(name) VALUES ('${safeName}');\nCOMMIT;`);
    log(`applied ${file}`);
  }
}

/**
 * Arabic/German content (templates, patient names) requires a UTF8 database. A cluster created with an
 * OS-locale default (e.g. WIN1256, LATIN1) would reject or corrupt it, so refuse to migrate early.
 */
async function assertUtf8(database: Database) {
  const { sql } = await import("drizzle-orm");
  const enc = rowsOf<{ e: string }>(await database.db.execute(sql`SELECT pg_encoding_to_char(encoding) AS e FROM pg_database WHERE datname = current_database()`))[0]?.e;
  if (enc && enc.toUpperCase() !== "UTF8") {
    throw new Error(
      `Database encoding is ${enc}; Clinicsy requires UTF8. Create it with: CREATE DATABASE <name> ENCODING 'UTF8' TEMPLATE template0;`,
    );
  }
}

/** node-postgres returns {rows}, PGlite returns {rows} too; normalise defensively. */
export function rowsOf<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  const r = res as { rows?: T[] };
  return r.rows ?? [];
}
