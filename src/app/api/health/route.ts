import { sql } from "drizzle-orm";
import { checkPoolIsolation, withAnon } from "@/lib/db/tenant";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/** Liveness + (in production) a hard check that the tenant pool cannot assume the BYPASSRLS role. */
export async function GET() {
  try {
    await withAnon((tx) => tx.execute(sql`SELECT 1`));
    if (process.env.NODE_ENV === "production") {
      const problem = await checkPoolIsolation();
      if (problem) {
        logger.error("health.pool_isolation", { problem });
        return Response.json({ ok: false, error: "db_role_misconfigured" }, { status: 503 });
      }
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
