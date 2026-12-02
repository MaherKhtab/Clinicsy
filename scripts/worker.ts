/**
 * Notification worker: `npm run worker`. Polls due jobs every 15s. Several instances may run in
 * parallel (claims use FOR UPDATE SKIP LOCKED). Serverless deployments can instead call
 * POST /api/cron/notifications with `Authorization: Bearer $CRON_SECRET` on a schedule.
 */
import { processDueNotifications } from "../src/modules/notifications/worker";
import { runRetentionCleanup } from "../src/modules/maintenance/service";

const CLEANUP_EVERY_MS = 6 * 60 * 60 * 1000;
let lastCleanup = 0;

const INTERVAL_MS = Number(process.env.WORKER_INTERVAL_MS ?? 15000);
let stopping = false;
process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));

while (!stopping) {
  try {
    const r = await processDueNotifications({ limit: 50 });
    if (r.claimed) console.log(JSON.stringify({ msg: "worker.batch", ...r }));
    if (Date.now() - lastCleanup > CLEANUP_EVERY_MS) {
      lastCleanup = Date.now();
      console.log(JSON.stringify({ msg: "worker.cleanup", ...(await runRetentionCleanup()) }));
    }
  } catch (e) {
    console.error(JSON.stringify({ msg: "worker.error", error: e instanceof Error ? e.message : String(e) }));
  }
  await new Promise((r) => setTimeout(r, INTERVAL_MS));
}
process.exit(0);
