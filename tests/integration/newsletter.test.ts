import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { ZodError } from "zod";
import { useTestDatabase } from "../helpers/db";
import { withAnon, withPlatform } from "@/lib/db/tenant";
import { newsletterSubscribers, notificationJobs } from "@/lib/db/schema";
import { resetRateLimits } from "@/lib/rate-limit";
import { renderEmail } from "@/modules/notifications/templates";
import { runRetentionCleanup } from "@/modules/maintenance/service";
import {
  NEWSLETTER_RATE, confirmSubscription, listSubscribers, subscribe, unsubscribe, unsubscribeSignature,
} from "@/modules/newsletter/service";

useTestDatabase();

const valid = { email: "Reader@Clinic.example", locale: "de", consent: true };
const meta = { ip: "198.51.100.7" };

/** The confirmation link is only in the queued email: read the token from there, as the reader would. */
async function lastToken() {
  const jobs = await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.kind, "newsletter_confirmation")));
  const url = String(jobs.sort((a, b) => +b.createdAt - +a.createdAt)[0]?.payload.url ?? "");
  return new URL(url).searchParams.get("token")!;
}

beforeEach(async () => {
  await resetRateLimits();
  await withPlatform(async (tx) => {
    await tx.delete(newsletterSubscribers);
    await tx.delete(notificationJobs).where(eq(notificationJobs.kind, "newsletter_confirmation"));
  });
});

describe("blog newsletter (double opt-in)", () => {
  it("stores a pending address and queues a confirmation email in its language", async () => {
    await subscribe(valid, meta);
    const [row] = await listSubscribers();
    expect(row).toMatchObject({ email: "reader@clinic.example", status: "pending", locale: "de", unsubscribeUrl: null });
    const jobs = await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.kind, "newsletter_confirmation")));
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ recipientEmail: "reader@clinic.example", locale: "de", clinicId: null });
    expect(renderEmail("newsletter_confirmation", "de", { url: "https://x" }).text).toContain("Abonnement bestätigen: https://x");
  });

  it("confirms only with the right, unexpired token, once", async () => {
    await subscribe(valid, meta);
    const token = await lastToken();
    expect(await confirmSubscription("not-the-token-but-long-enough")).toBe(false);
    expect(await confirmSubscription(token)).toBe(true);
    expect(await confirmSubscription(token)).toBe(false);
    const row = (await listSubscribers())[0]!;
    expect(row.status).toBe("confirmed");
    expect(row.confirmTokenHash).toBeNull();
    expect(row.unsubscribeUrl).toContain(`/resources/blog/unsubscribe?id=${row.id}&sig=`);

    await subscribe(valid, meta);
    expect(await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.kind, "newsletter_confirmation")))).toHaveLength(1);
  });

  it("refuses an expired link, and the cleanup removes never-confirmed addresses", async () => {
    await subscribe(valid, meta);
    const token = await lastToken();
    await withPlatform((tx) => tx.update(newsletterSubscribers).set({ confirmExpiresAt: new Date(Date.now() - 1000) }));
    expect(await confirmSubscription(token)).toBe(false);
    expect((await runRetentionCleanup()).newsletterPending).toBe(1);
    expect(await listSubscribers()).toHaveLength(0);
  });

  it("unsubscribes only with a valid signature, and deletes the address", async () => {
    await subscribe(valid, meta);
    await confirmSubscription(await lastToken());
    const row = (await listSubscribers())[0]!;
    expect(await unsubscribe(row.id, "forged")).toBe(false);
    expect(await unsubscribe(crypto.randomUUID(), unsubscribeSignature(row.id))).toBe(false);
    expect(await unsubscribe(row.id, unsubscribeSignature(row.id))).toBe(true);
    expect(await listSubscribers()).toHaveLength(0);
  });

  it("validates input, drops bots, limits requests, and keeps the table from the public role", async () => {
    await expect(subscribe({ ...valid, consent: false }, meta)).rejects.toBeInstanceOf(ZodError);
    await expect(subscribe({ ...valid, email: "nope" }, meta)).rejects.toBeInstanceOf(ZodError);
    await subscribe({ ...valid, fax: "x" }, meta);
    expect(await listSubscribers()).toHaveLength(0);

    for (let i = 0; i < NEWSLETTER_RATE.email.limit + 2; i++) await subscribe(valid, { ip: `203.0.113.${i}` });
    const jobs = await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.kind, "newsletter_confirmation")));
    expect(jobs).toHaveLength(NEWSLETTER_RATE.email.limit);

    await resetRateLimits();
    for (let i = 0; i < NEWSLETTER_RATE.ip.limit; i++) await subscribe({ ...valid, email: `r${i}@clinic.example` }, meta);
    await expect(subscribe({ ...valid, email: "late@clinic.example" }, meta)).rejects.toMatchObject({ code: "RATE_LIMITED" });

    await expect(withAnon((tx) => tx.select().from(newsletterSubscribers))).rejects.toThrow();
  });
});
