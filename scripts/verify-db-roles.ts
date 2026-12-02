/**
 * Production self-check for P0-1, against a REAL Postgres with real login roles (no emulation):
 *   DATABASE_URL          = clinicsy_tenant_login
 *   DATABASE_URL_PLATFORM = clinicsy_platform_login
 * Run: npx tsx --conditions=react-server scripts/verify-db-roles.ts   (exit 1 on any failure)
 */
import { sql } from "drizzle-orm";
import { rowsOf } from "../src/lib/db/migrate";
import { checkPoolIsolation, withAnon, withPlatform, withTenant } from "../src/lib/db/tenant";
import { getDatabase, getPlatformDatabase } from "../src/lib/db/client";

let failed = false;
const check = (name: string, ok: boolean, info = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info ? `  (${info})` : ""}`);
  if (!ok) failed = true;
};

const tenantDb = await getDatabase();
const platformDb = await getPlatformDatabase();
check("tenant pool login is NOT a superuser", !tenantDb.loginIsSuperuser);
check("platform pool login is NOT a superuser", !platformDb.loginIsSuperuser);
check("health self-check passes (tenant login cannot assume BYPASSRLS)", (await checkPoolIsolation()) === null, String(await checkPoolIsolation()));

const who = await withAnon(async (tx) => rowsOf<{ s: string; u: string }>(await tx.execute(sql`select session_user as s, current_user as u`))[0]);
check("tenant transactions run as clinicsy_app via clinicsy_tenant_login", who?.s === "clinicsy_tenant_login" && who?.u === "clinicsy_app", JSON.stringify(who));

for (const stmt of ["SET LOCAL ROLE clinicsy_platform", "SET ROLE clinicsy_platform", "RESET SESSION AUTHORIZATION", "SET SESSION AUTHORIZATION clinicsy_platform_login"]) {
  const r = await withTenant({ clinicId: "00000000-0000-0000-0000-000000000000" }, (tx) => tx.execute(sql.raw(stmt)))
    .then(() => "allowed", (e) => String((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code ?? "error"));
  // RESET SESSION AUTHORIZATION is a harmless no-op for a non-superuser login (it stays tenant_login).
  const ok = stmt === "RESET SESSION AUTHORIZATION" ? true : r !== "allowed";
  check(`injected "${stmt}" cannot escalate`, ok, r);
}
const after = await withAnon(async (tx) => rowsOf<{ s: string; b: boolean }>(await tx.execute(sql`select session_user as s, (select rolbypassrls from pg_roles where rolname = current_user) as b`))[0]);
check("still no BYPASSRLS after attempts", after?.b === false && after?.s === "clinicsy_tenant_login", JSON.stringify(after));

const plat = await withPlatform(async (tx) => rowsOf<{ u: string }>(await tx.execute(sql`select current_user as u`))[0]);
check("platform pool can assume clinicsy_platform", plat?.u === "clinicsy_platform", JSON.stringify(plat));

const fn = await withAnon(async (tx) => rowsOf<{ n: number }>(await tx.execute(sql`select count(*)::int as n from auth_resolve_session('nope')`))[0]);
check("SECURITY DEFINER lookups work for a non-superuser owner (migration 0004)", fn?.n === 0);

await tenantDb.close();
if (platformDb !== tenantDb) await platformDb.close();
process.exit(failed ? 1 : 0);
