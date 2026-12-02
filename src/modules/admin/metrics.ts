import { sql } from "drizzle-orm";
import { withPlatform } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";

export interface OperationalMetrics {
  notifications: { pending: number; due: number; failed24h: number; oldestDueAgeSeconds: number };
  webhooks: { unprocessed: number; oldestUnprocessedAgeSeconds: number };
  appointments: { created24h: number };
  alerts: string[];
}

/** Alert thresholds: deliberately simple so on-call can act on them without a dashboard. */
export const THRESHOLDS = { dueBacklogSeconds: 15 * 60, failed24h: 10, webhookAgeSeconds: 10 * 60 } as const;

/** Cross-tenant health counters for monitoring (P2-4). Counts only — no tenant or patient data. */
export async function operationalMetrics(): Promise<OperationalMetrics> {
  const row = await withPlatform(async (tx) => rowsOf<Record<string, string | number | null>>(await tx.execute(sql`
    SELECT
      (SELECT count(*) FROM notification_jobs WHERE status = 'pending')::int AS pending,
      (SELECT count(*) FROM notification_jobs WHERE status = 'pending' AND run_at <= now())::int AS due,
      (SELECT count(*) FROM notification_jobs WHERE status = 'failed' AND created_at > now() - interval '24 hours')::int AS failed24h,
      coalesce(extract(epoch FROM now() - (SELECT min(run_at) FROM notification_jobs WHERE status = 'pending' AND run_at <= now())), 0)::int AS oldest_due,
      (SELECT count(*) FROM webhook_events WHERE processed_at IS NULL)::int AS wh_unprocessed,
      coalesce(extract(epoch FROM now() - (SELECT min(received_at) FROM webhook_events WHERE processed_at IS NULL)), 0)::int AS wh_oldest,
      (SELECT count(*) FROM appointments WHERE created_at > now() - interval '24 hours')::int AS appts24h
  `))[0] ?? {});
  const n = (k: string) => Number(row[k] ?? 0);
  const m: OperationalMetrics = {
    notifications: { pending: n("pending"), due: n("due"), failed24h: n("failed24h"), oldestDueAgeSeconds: n("oldest_due") },
    webhooks: { unprocessed: n("wh_unprocessed"), oldestUnprocessedAgeSeconds: n("wh_oldest") },
    appointments: { created24h: n("appts24h") },
    alerts: [],
  };
  if (m.notifications.oldestDueAgeSeconds > THRESHOLDS.dueBacklogSeconds) m.alerts.push("notification_worker_stalled");
  if (m.notifications.failed24h > THRESHOLDS.failed24h) m.alerts.push("notification_failures_high");
  if (m.webhooks.oldestUnprocessedAgeSeconds > THRESHOLDS.webhookAgeSeconds) m.alerts.push("webhooks_stuck");
  return m;
}
