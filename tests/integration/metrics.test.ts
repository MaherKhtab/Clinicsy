import { beforeAll, describe, expect, it } from "vitest";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withPlatform } from "@/lib/db/tenant";
import { notificationJobs } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { operationalMetrics } from "@/modules/admin/metrics";
import { GET } from "@/app/api/health/metrics/route";

useTestDatabase();
let clinicId = "";

beforeAll(async () => {
  clinicId = (await seedDemoClinic()).clinicId;
  (env() as { CRON_SECRET?: string }).CRON_SECRET = "metrics-secret";
});

describe("P2-4 operational metrics", () => {
  it("is protected by the cron secret", async () => {
    expect((await GET(new Request("http://x/api/health/metrics"))).status).toBe(401);
    expect((await GET(new Request("http://x/api/health/metrics", { headers: { authorization: "Bearer wrong-secret-xx" } }))).status).toBe(401);
  });

  it("reports counters and raises an alert for a stalled notification backlog", async () => {
    const ok = await operationalMetrics();
    expect(ok.alerts).toEqual([]);
    await withPlatform((tx) => tx.insert(notificationJobs).values({
      clinicId, kind: "appointment_cancelled", recipientEmail: "x@example.test", dedupeKey: `stalled-${Date.now()}`,
      runAt: new Date(Date.now() - 60 * 60_000),
    }));
    const m = await operationalMetrics();
    expect(m.notifications.due).toBeGreaterThanOrEqual(1);
    expect(m.notifications.oldestDueAgeSeconds).toBeGreaterThan(3000);
    expect(m.alerts).toContain("notification_worker_stalled");
    const res = await GET(new Request("http://x/api/health/metrics", { headers: { authorization: "Bearer metrics-secret" } }));
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toMatch(/@example\.test/); // counts only, no PII
  });
});
