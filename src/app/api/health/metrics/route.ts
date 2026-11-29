import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { operationalMetrics } from "@/modules/admin/metrics";

export const dynamic = "force-dynamic";

/**
 * Monitoring endpoint (P2-4): `Authorization: Bearer $CRON_SECRET`. Returns 503 when any alert fires,
 * so a plain HTTP uptime check can page on-call without parsing JSON.
 */
export async function GET(req: Request) {
  const secret = env().CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const m = await operationalMetrics();
  return Response.json(m, { status: m.alerts.length ? 503 : 200, headers: { "cache-control": "no-store" } });
}
