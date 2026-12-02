import "server-only";
import { createDatabase, type Database } from "./driver";

/**
 * Two handles (P0-1):
 *   tenant   — DATABASE_URL, login role clinicsy_tenant_login (can only assume clinicsy_app)
 *   platform — DATABASE_URL_PLATFORM, login role clinicsy_platform_login (admin, webhooks, worker)
 * If DATABASE_URL_PLATFORM is unset (dev / PGlite) both use the same handle and the login roles
 * are emulated per transaction (see tenant.ts).
 */
const g = globalThis as unknown as { __clinicsyDb?: Promise<Database>; __clinicsyPlatformDb?: Promise<Database> };

export function getDatabase(): Promise<Database> {
  if (!g.__clinicsyDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    g.__clinicsyDb = createDatabase(url);
  }
  return g.__clinicsyDb;
}

export function getPlatformDatabase(): Promise<Database> {
  if (!g.__clinicsyPlatformDb) {
    const url = process.env.DATABASE_URL_PLATFORM;
    g.__clinicsyPlatformDb = url && url !== process.env.DATABASE_URL ? createDatabase(url) : getDatabase();
  }
  return g.__clinicsyPlatformDb;
}

/** Test hook: inject an already-migrated database (used for both pools). */
export function setDatabase(db: Database) {
  g.__clinicsyDb = Promise.resolve(db);
  g.__clinicsyPlatformDb = Promise.resolve(db);
}
