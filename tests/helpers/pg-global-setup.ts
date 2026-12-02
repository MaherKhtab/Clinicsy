/**
 * Vitest global setup for real-Postgres runs (TEST_DATABASE_URL). Migrates ONE template database
 * before any test file starts; each file then clones it (see helpers/db.ts). This avoids parallel
 * files racing on cluster-global DDL (CREATE ROLE / GRANT) on a fresh cluster, and is much faster.
 */
import { createDatabase } from "../../src/lib/db/driver";
import { runMigrations } from "../../src/lib/db/migrate";

export const TEMPLATE_DB = "clinicsy_test_template";

export default async function setup() {
  const adminUrl = process.env.TEST_DATABASE_URL;
  if (!adminUrl) return; // PGlite mode: nothing shared
  process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret-00";
  const admin = await createDatabase(adminUrl);
  await admin.execScript(`DROP DATABASE IF EXISTS ${TEMPLATE_DB} WITH (FORCE)`);
  await admin.execScript(`CREATE DATABASE ${TEMPLATE_DB} ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'`);
  const url = new URL(adminUrl);
  url.pathname = `/${TEMPLATE_DB}`;
  const tpl = await createDatabase(url.toString());
  await runMigrations(tpl);
  await tpl.close(); // no open connections allowed on a template while it is cloned
  await admin.close();
  return async () => {
    const a = await createDatabase(adminUrl);
    await a.execScript(`DROP DATABASE IF EXISTS ${TEMPLATE_DB} WITH (FORCE)`);
    await a.close();
  };
}
