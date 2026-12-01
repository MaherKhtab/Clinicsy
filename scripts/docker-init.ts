/**
 * One-shot init used by `docker compose up` (service "init"), safe to re-run:
 *   1. applies migrations with the owner account (MIGRATION_DATABASE_URL)
 *   2. sets the passwords of the two login roles used by the app (TENANT_DB_PASSWORD / PLATFORM_DB_PASSWORD)
 *   3. optionally seeds the demo clinic once (SEED_DEMO=1) and promotes PLATFORM_ADMIN_EMAILS
 */
import { sql } from "drizzle-orm";
import { createDatabase } from "../src/lib/db/driver";
import { runMigrations, rowsOf } from "../src/lib/db/migrate";
import { setDatabase } from "../src/lib/db/client";

const url = process.env.MIGRATION_DATABASE_URL;
if (!url) throw new Error("MIGRATION_DATABASE_URL is required");
const tenantPw = process.env.TENANT_DB_PASSWORD;
const platformPw = process.env.PLATFORM_DB_PASSWORD;
if (!tenantPw || !platformPw) throw new Error("TENANT_DB_PASSWORD and PLATFORM_DB_PASSWORD are required");

const database = await createDatabase(url);
await runMigrations(database, console.log);
setDatabase(database);
const { db } = database;

// Passwords are operational config, never part of migrations (see 0004_login_roles.sql).
await db.execute(sql.raw(`ALTER ROLE clinicsy_tenant_login PASSWORD '${tenantPw.replace(/'/g, "''")}'`));
await db.execute(sql.raw(`ALTER ROLE clinicsy_platform_login PASSWORD '${platformPw.replace(/'/g, "''")}'`));
console.log("login role passwords set");

if (process.env.SEED_DEMO === "1") {
  const exists = rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from clinics where slug = 'demo'`))[0]?.n;
  if (exists) {
    console.log("demo clinic already exists — skipping");
  } else {
    const { seedDemoClinic } = await import("../tests/helpers/fixtures");
    const demo = await seedDemoClinic({ email: "demo@clinicsy.test", password: "Demo-Password-1", slug: "demo" });
    console.log(`demo clinic: /app/${demo.slug}  site: /site/${demo.slug}`);
  }
}

const { promotePlatformAdmins } = await import("../src/modules/admin/service");
const emails = (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
console.log(`platform admins promoted: ${await promotePlatformAdmins(emails)}`);
await database.close();
console.log("init done");
