import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withPlatform, withTenant } from "@/lib/db/tenant";
import { invoices, notificationJobs, plans, subscriptions, webhookEvents } from "@/lib/db/schema";
import { adminSetPlan, processStripeEvent } from "@/modules/billing/service";
import { createDoctor } from "@/modules/doctors/service";
import { addDomain, verifyDomain } from "@/modules/domains/service";
import { getEditorState, getPublicSite, getSiteCatalogue, publish, restoreVersion, saveDraft, resolveClinicIdByHost } from "@/modules/website/service";
import { enqueueNotification } from "@/modules/notifications/queue";
import { processDueNotifications } from "@/modules/notifications/worker";

const db = useTestDatabase();
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let C: Seed;

beforeAll(async () => {
  C = await seedDemoClinic();
});

describe("plan guard (entitlements)", () => {
  it("starter plan caps doctors at 3 and forbids custom domains", async () => {
    await adminSetPlan(C.userId, C.clinicId, "starter", "active");
    await createDoctor(C.ctx, { displayName: "Dr. C" }); // 3rd
    await expect(createDoctor(C.ctx, { displayName: "Dr. D" })).rejects.toMatchObject({ code: "PLAN_LIMIT", details: { feature: "doctors", limit: 3 } });
    await expect(addDomain(C.ctx, "www.praxis-test.de")).rejects.toMatchObject({ code: "PLAN_LIMIT" });
  });

  it("canceled subscription blocks growth", async () => {
    await adminSetPlan(C.userId, C.clinicId, "professional", "canceled");
    await expect(createDoctor(C.ctx, { displayName: "Dr. E" })).rejects.toMatchObject({ code: "PLAN_LIMIT", details: { reason: "subscription_inactive" } });
    await adminSetPlan(C.userId, C.clinicId, "professional", "active");
    await createDoctor(C.ctx, { displayName: "Dr. E" });
  });
});

describe("stripe webhooks", () => {
  it("are idempotent: replays are ignored, effects applied once", async () => {
    await withPlatform((tx) => tx.update(subscriptions).set({ stripeCustomerId: "cus_1", stripeSubscriptionId: "sub_1" }).where(eq(subscriptions.clinicId, C.clinicId)));
    const ev = {
      id: "evt_test_1", type: "invoice.paid",
      data: { object: { id: "in_1", object: "invoice", customer: "cus_1", subscription: "sub_1", amount_due: 9900, currency: "eur", status: "paid", hosted_invoice_url: "https://invoice.stripe.com/i/1" } },
    };
    expect(await processStripeEvent(ev)).toBe("processed");
    expect(await processStripeEvent(ev)).toBe("duplicate");
    const rows = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(invoices));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.amountCents).toBe(9900);
    const logged = await withPlatform((tx) => tx.select().from(webhookEvents).where(eq(webhookEvents.eventId, "evt_test_1")));
    expect(logged[0]!.processedAt).not.toBeNull();
  });

  it("subscription updates map status, plan and period (both API shapes)", async () => {
    process.env.STRIPE_PRICE_MULTI_LOCATION = "price_multi";
    const { env } = await import("@/lib/env");
    (env() as { STRIPE_PRICE_MULTI_LOCATION?: string }).STRIPE_PRICE_MULTI_LOCATION = "price_multi";
    await processStripeEvent({
      id: "evt_test_2", type: "customer.subscription.updated",
      data: { object: { id: "sub_1", object: "subscription", customer: "cus_1", status: "past_due", cancel_at_period_end: true,
        items: { data: [{ price: { id: "price_multi" }, current_period_end: 1900000000 }] }, metadata: { clinicId: C.clinicId } } },
    });
    const [sub] = await withPlatform((tx) => tx.select({ s: subscriptions, key: plans.key }).from(subscriptions).innerJoin(plans, eq(plans.id, subscriptions.planId)).where(eq(subscriptions.clinicId, C.clinicId)));
    expect(sub!.s.status).toBe("past_due");
    expect(sub!.key).toBe("multi_location");
    expect(sub!.s.cancelAtPeriodEnd).toBe(true);
    expect(sub!.s.currentPeriodEnd?.getTime()).toBe(1900000000 * 1000);
  });

  it("a failing handler rolls back so Stripe can retry", async () => {
    const bad = { id: "evt_test_bad", type: "invoice.paid", data: { object: { id: "in_bad", customer: "cus_1", amount_due: "not-a-number", currency: "eur", metadata: { clinicId: "00000000-0000-0000-0000-000000000000" } } } };
    await expect(processStripeEvent(bad)).rejects.toThrow();
    const logged = await withPlatform((tx) => tx.select().from(webhookEvents).where(eq(webhookEvents.eventId, "evt_test_bad")));
    expect(logged).toHaveLength(0);
  });
});

describe("website: catalogue for previews", () => {
  it("loads the clinic and its live catalogue for editors", async () => {
    const base = await getSiteCatalogue(C.ctx);
    expect(base.clinic.id).toBe(C.clinicId);
    expect(base.clinic.slug).toBe(C.slug);
    expect(base.catalogue.services.map((s) => s.id)).toContain(C.service.id);
    expect(base.catalogue.doctors.map((d) => d.id)).toEqual(expect.arrayContaining([C.doctor.id, C.doctor2.id]));
    expect(base.catalogue.branches.map((b) => b.id)).toContain(C.branch.id);
    expect(base.catalogue.branchHours.length).toBeGreaterThan(0);
  });

  it("is refused without website.edit", async () => {
    const noEdit = { ...C.ctx, permissions: new Set([...C.ctx.permissions].filter((p) => p !== "website.edit")) };
    await expect(getSiteCatalogue(noEdit)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("website: draft / publish / versions / domains", () => {
  it("draft changes never leak to the live site until publish", async () => {
    const before = await getPublicSite(C.clinicId);
    const liveTitle = JSON.stringify(before!.snapshot!.sections[0]);
    const state = await getEditorState(C.ctx);
    const draft = structuredClone(state.draft);
    const hero = draft.sections.find((s) => s.type === "hero")!;
    if (hero.type === "hero") hero.title = { de: "Neuer Titel" };
    await saveDraft(C.ctx, draft);
    expect(JSON.stringify((await getPublicSite(C.clinicId))!.snapshot!.sections[0])).toBe(liveTitle);
    const v = await publish(C.ctx);
    expect(v.versionNumber).toBe(2);
    const live = (await getPublicSite(C.clinicId))!.snapshot!.sections.find((s) => s.type === "hero");
    expect(live && live.type === "hero" && live.title.de).toBe("Neuer Titel");
    // rollback to v1
    const v1 = (await getEditorState(C.ctx)).versions.find((x) => x.versionNumber === 1)!;
    await restoreVersion(C.ctx, v1.id);
    expect(JSON.stringify((await getPublicSite(C.clinicId))!.snapshot!.sections[0])).toBe(liveTitle);
  });

  it("rejects unsafe drafts at the API boundary", async () => {
    const state = await getEditorState(C.ctx);
    await expect(saveDraft(C.ctx, { ...state.draft, sections: [{ id: "x", type: "hero", visible: true, title: {}, subtitle: {}, ctaLabel: {}, imageUrl: "javascript:alert(1)" }] })).rejects.toThrow();
    await expect(saveDraft(C.ctx, { ...state.draft, sections: [{ id: "x", type: "raw_html", html: "<script>" }] })).rejects.toThrow();
  });

  it("only VERIFIED custom domains resolve to a clinic; subdomains resolve by slug", async () => {
    const d = await addDomain(C.ctx, "www.praxis-beispiel.de");
    expect(await resolveClinicIdByHost("www.praxis-beispiel.de", "clinicsy.com")).toBeNull();
    expect(await verifyDomain(C.ctx, d.id, async () => [["wrong"]])).toBe(false);
    expect(await verifyDomain(C.ctx, d.id, async () => [[d.verificationToken]])).toBe(true);
    expect(await resolveClinicIdByHost("WWW.praxis-beispiel.de:443", "clinicsy.com")).toBe(C.clinicId);
    expect(await resolveClinicIdByHost(`${C.slug}.clinicsy.com`, "clinicsy.com")).toBe(C.clinicId);
    const other = await seedDemoClinic({ publishSite: false });
    await adminSetPlan(other.userId, other.clinicId, "professional", "active");
    await expect(addDomain(other.ctx, "www.praxis-beispiel.de")).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("notification worker", () => {
  it("retries with backoff and finally marks failed", async () => {
    const key = `fail-${Date.now()}`;
    await withTenant({ clinicId: C.clinicId }, (tx) => enqueueNotification(tx, {
      clinicId: C.clinicId, kind: "staff_invitation", recipientEmail: "flaky@example.test", locale: "en", payload: { url: "https://x" }, dedupeKey: key,
    }));
    await withPlatform((tx) => tx.update(notificationJobs).set({ maxAttempts: 2 }).where(eq(notificationJobs.dedupeKey, key)));
    const failing = { send: async () => { throw new Error("smtp down"); } };
    const r1 = await processDueNotifications({ provider: failing });
    expect(r1.retried).toBeGreaterThanOrEqual(1);
    let [job] = await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.dedupeKey, key)));
    expect(job!.status).toBe("pending");
    expect(job!.runAt.getTime()).toBeGreaterThan(Date.now());
    // fast-forward: make it due again
    await withPlatform((tx) => tx.update(notificationJobs).set({ runAt: new Date(0) }).where(eq(notificationJobs.dedupeKey, key)));
    const r2 = await processDueNotifications({ provider: failing });
    expect(r2.failed).toBeGreaterThanOrEqual(1);
    [job] = await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.dedupeKey, key)));
    expect(job!.status).toBe("failed");
    expect(job!.lastError).toBe("smtp down");
  });

  it("does not double-send already sent jobs", async () => {
    db.sent.length = 0;
    await processDueNotifications();
    const n = db.sent.length;
    await processDueNotifications();
    expect(db.sent.length).toBe(n);
  });
});
