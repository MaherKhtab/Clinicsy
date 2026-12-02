import { afterAll, beforeAll } from "vitest";
import { randomBytes } from "node:crypto";
import { createDatabase, createPglite, type Database } from "../../src/lib/db/driver";
import { runMigrations } from "../../src/lib/db/migrate";
import { setDatabase } from "../../src/lib/db/client";
import { setEmailProvider, type OutgoingEmail } from "../../src/modules/notifications/provider";
import { TEMPLATE_DB } from "./pg-global-setup";

/**
 * Fresh, fully migrated database per test file.
 *   default:            in-memory PGlite (Postgres compiled to WASM; RLS, roles, EXCLUDE all enforced)
 *   TEST_DATABASE_URL:  real Postgres (CI) — a throw-away database is created and dropped per file,
 *                       which also exercises true connection-level concurrency.
 */
export function useTestDatabase() {
  const state: { db: Database | null; sent: OutgoingEmail[] } = { db: null, sent: [] };
  let dropDb: (() => Promise<void>) | null = null;

  beforeAll(async () => {
    const adminUrl = process.env.TEST_DATABASE_URL;
    if (adminUrl) {
      const name = `clinicsy_test_${randomBytes(6).toString("hex")}`;
      const admin = await createDatabase(adminUrl);
      // Clone the template migrated once by pg-global-setup.ts (UTF8, all migrations applied).
      await admin.execScript(`CREATE DATABASE ${name} TEMPLATE ${TEMPLATE_DB}`);
      const url = new URL(adminUrl);
      url.pathname = `/${name}`;
      state.db = await createDatabase(url.toString());
      dropDb = async () => {
        await state.db?.close();
        await admin.execScript(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
        await admin.close();
      };
    } else {
      state.db = await createPglite();
      dropDb = async () => { await state.db?.close(); };
    }
    await runMigrations(state.db);
    setDatabase(state.db);
    setEmailProvider({ send: async (m) => { state.sent.push(m); return { id: `test-${state.sent.length}` }; } });
  });

  afterAll(async () => {
    setEmailProvider(null);
    await dropDb?.();
  });
  return state;
}
