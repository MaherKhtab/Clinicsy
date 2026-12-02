import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { processDueNotifications } from "@/modules/notifications/worker";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = env().CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

/** Serverless alternative to `npm run worker`: call every minute with `Authorization: Bearer $CRON_SECRET`. */
export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const result = await processDueNotifications({ limit: 50 });
  return Response.json(result);
}
