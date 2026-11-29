import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { runRetentionCleanup } from "@/modules/maintenance/service";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = env().CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  return Boolean(secret) && given.length === secret!.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret!));
}

/** Daily retention cleanup for serverless deployments (`Authorization: Bearer $CRON_SECRET`). */
export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await runRetentionCleanup());
}
