/**
 * Driver abstraction: real Postgres (node-postgres pool) or embedded PGlite (WASM Postgres 17).
 * PGlite is used for tests and Docker-less dev/e2e; it enforces RLS, roles and exclusion
 * constraints exactly like Postgres, but it is single-connection (transactions serialize).
 */
import type { PgDatabase, PgTransaction } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Db = PgDatabase<any, typeof schema>;
export type Tx = PgTransaction<any, typeof schema, any>;
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface Database {
  db: Db;
  /** Execute a multi-statement SQL script outside any role switch (migrations only). */
  execScript(sql: string): Promise<void>;
  close(): Promise<void>;
  kind: "pg" | "pglite";
  /**
   * Whether the pool LOGS IN as a superuser (local docker / PGlite). Measured once at creation, before
   * any transaction: PGlite does not revert SET LOCAL SESSION AUTHORIZATION, so session_user cannot be
   * trusted afterwards. Superuser logins get per-pool login roles emulated (see tenant.ts).
   */
  loginIsSuperuser: boolean;
}

async function measureSuperuser(db: Db): Promise<boolean> {
  const { sql } = await import("drizzle-orm");
  const res = (await db.execute(sql`SELECT rolsuper AS s FROM pg_roles WHERE rolname = session_user`)) as unknown as { rows?: { s: boolean }[] };
  return Boolean(res.rows?.[0]?.s);
}

export async function createDatabase(url: string): Promise<Database> {
  if (url.startsWith("pglite://")) {
    const location = url.slice("pglite://".length);
    return createPglite(location === "memory" || location === "" ? undefined : location);
  }
  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 10) });
  const db = drizzle(pool, { schema }) as unknown as Db;
  return {
    kind: "pg",
    db,
    loginIsSuperuser: await measureSuperuser(db),
    async execScript(sql) {
      await pool.query(sql);
    },
    async close() {
      await pool.end();
    },
  };
}

export async function createPglite(dataDir?: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
  const { drizzle } = await import("drizzle-orm/pglite");
  if (dataDir) {
    const fs = await import("node:fs");
    fs.mkdirSync(dataDir, { recursive: true });
  }
  // NB: PGlite 0.6 ignores `extensions` with the `new PGlite(undefined, opts)` form; use create().
  const client = await PGlite.create({ ...(dataDir ? { dataDir } : {}), extensions: { btree_gist } });
  const db = drizzle(client, { schema }) as unknown as Db;
  return {
    kind: "pglite",
    db,
    loginIsSuperuser: await measureSuperuser(db),
    async execScript(sql) {
      await client.exec(sql);
    },
    async close() {
      await client.close();
    },
  };
}
