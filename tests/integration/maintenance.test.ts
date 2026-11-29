import { beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withPlatform } from "@/lib/db/tenant";
import { notificationJobs, sessions, userTokens, webhookEvents } from "@/lib/db/schema";
import { createSession } from "@/modules/auth/service";
import { runRetentionCleanup } from "@/modules/maintenance/service";

useTestDatabase();
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let C: Seed;
const DAY = 86400000;

beforeAll(async () => {
  C = await seedDemoClinic();
});

describe("P0-4 retention cleanup", () => {
  it("deletes only expired / old finished records and keeps live data", async () => {
    await createSession(C.userId); // live
    const old = new Date(Date.now() - 200 * DAY);
    await withPlatform(async (tx) => {
      await tx.insert(sessions).values({ userId: C.userId, tokenHash: "expired-session", expiresAt: new Date(Date.now() - DAY) });
      await tx.insert(userTokens).values({ userId: C.userId, purpose: "reset_password", tokenHash: "old-used", expiresAt: old, usedAt: old, createdAt: old });
      await tx.insert(notificationJobs).values([
        { clinicId: C.clinicId, kind: "appointment_cancelled", recipientEmail: "a@example.test", dedupeKey: "old-sent", status: "sent", createdAt: old },
        { clinicId: C.clinicId, kind: "appointment_cancelled", recipientEmail: "a@example.test", dedupeKey: "old-pending", status: "pending", createdAt: old },
        { clinicId: C.clinicId, kind: "appointment_cancelled", recipientEmail: "a@example.test", dedupeKey: "new-sent", status: "sent" },
      ]);
      await tx.insert(webhookEvents).values({ provider: "stripe", eventId: "evt_old", type: "x", payload: {}, receivedAt: old, processedAt: old });
    });

    const r = await runRetentionCleanup();
    expect(r.sessions).toBe(1);
    expect(r.userTokens).toBeGreaterThanOrEqual(1);
    expect(r.notificationJobs).toBe(1);
    expect(r.webhookEvents).toBe(1);

    const jobs = await withPlatform((tx) => tx.select({ k: notificationJobs.dedupeKey }).from(notificationJobs)
      .where(inArray(notificationJobs.dedupeKey, ["old-sent", "old-pending", "new-sent"])));
    expect(jobs.map((j) => j.k).sort()).toEqual(["new-sent", "old-pending"]); // never deletes undelivered mail
    const live = await withPlatform((tx) => tx.select().from(sessions).where(eq(sessions.userId, C.userId)));
    expect(live.length).toBeGreaterThanOrEqual(1);

    expect(await runRetentionCleanup()).toMatchObject({ sessions: 0, notificationJobs: 0, webhookEvents: 0 }); // idempotent
  });
});
