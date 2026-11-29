import "server-only";
import { sql } from "drizzle-orm";
import { getDatabase, getPlatformDatabase } from "./client";
import { rowsOf } from "./migrate";
import type { Tx } from "./driver";

export type { Tx };

type Role = "clinicsy_app" | "clinicsy_platform";
const LOGIN_FOR: Record<Role, string> = { clinicsy_app: "clinicsy_tenant_login", clinicsy_platform: "clinicsy_platform_login" };

/**
 * Every database unit of work goes through one of these helpers. They open a transaction on the
 * pool for the role, drop privileges to a dedicated role and pin the tenant/user GUCs for RLS.
 * Nothing outside this file should call db.transaction() or query the root handle directly.
 */
async function run<T>(role: Role, tenantId: string | null, userId: string | null, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const database = role === "clinicsy_platform" ? await getPlatformDatabase() : await getDatabase();
  // Superuser login (dev/test): emulate the per-pool login role so membership rules match production.
  const emulate = database.loginIsSuperuser;
  return database.db.transaction(async (tx) => {
    // Role names are constants (not user input), so sql.raw is safe here.
    if (emulate) await tx.execute(sql.raw(`SET LOCAL SESSION AUTHORIZATION ${LOGIN_FOR[role]}`));
    await tx.execute(sql.raw(`SET LOCAL ROLE ${role}`));
    await tx.execute(
      sql`SELECT set_config('app.current_tenant_id', ${tenantId ?? ""}, true),
                 set_config('app.current_user_id', ${userId ?? ""}, true)`,
    );
    return fn(tx as Tx);
  });
}

/** Tenant-scoped work. clinicId MUST come from a server-side membership/host resolution. */
export function withTenant<T>(ctx: { clinicId: string; userId?: string | null }, fn: (tx: Tx) => Promise<T>) {
  return run("clinicsy_app", ctx.clinicId, ctx.userId ?? null, fn);
}

/** Work on behalf of an authenticated user with no clinic selected (profile, clinic switcher). */
export function withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>) {
  return run("clinicsy_app", null, userId, fn);
}

/** Anonymous work (public pages, login). Only SECURITY DEFINER lookups and public rows are visible. */
export function withAnon<T>(fn: (tx: Tx) => Promise<T>) {
  return run("clinicsy_app", null, null, fn);
}

/** Cross-tenant platform work. Only for owner-admin, webhooks and the notification worker. */
export function withPlatform<T>(fn: (tx: Tx) => Promise<T>) {
  return run("clinicsy_platform", null, null, fn);
}

/** Re-pin tenant/user inside an already open transaction (signup creates the tenant mid-flight). */
export async function setTenantContext(tx: Tx, tenantId: string | null, userId: string | null) {
  await tx.execute(
    sql`SELECT set_config('app.current_tenant_id', ${tenantId ?? ""}, true),
               set_config('app.current_user_id', ${userId ?? ""}, true)`,
  );
}

/**
 * Startup self-check for production: the tenant pool's login must NOT be able to assume the
 * BYPASSRLS role. Returns a problem description, or null when correctly configured.
 */
export async function checkPoolIsolation(): Promise<string | null> {
  const database = await getDatabase();
  if (database.loginIsSuperuser) return "tenant pool logs in as a superuser (emulated roles: dev/test only)";
  const r = rowsOf<{ m: boolean }>(await database.db.execute(sql`SELECT pg_has_role(session_user, 'clinicsy_platform', 'MEMBER') AS m`));
  return r[0]?.m ? "tenant pool login is a member of clinicsy_platform — use clinicsy_tenant_login" : null;
}
