import { describe, expect, it } from "vitest";
import { appointmentScope, assertCan, canAccessAppointment } from "@/modules/rbac/policy";
import type { ClinicContext, Permission } from "@/modules/rbac/permissions";
import { checkLimit, isSubscriptionUsable, type Entitlements } from "@/modules/billing/entitlements";
import { canTransition } from "@/modules/appointments/service";

function ctx(roleKey: string, perms: Permission[], extra: Partial<ClinicContext> = {}): ClinicContext {
  return {
    clinicId: "c1", userId: "u1", membershipId: "m1", roleKey, permissions: new Set(perms), branchIds: null, doctorId: null, emailVerified: true,
    clinic: { id: "c1", slug: "c", name: "C", timezone: "UTC", defaultLocale: "de", currency: "EUR", status: "active", onboardingStep: 6, onboardingCompletedAt: new Date() },
    ...extra,
  };
}

describe("RBAC policy", () => {
  it("denies missing permissions", () => {
    expect(() => assertCan(ctx("receptionist", ["appointments.read"]), "billing.manage")).toThrow(/Not allowed/);
    expect(() => assertCan(ctx("owner", ["billing.manage"]), "billing.manage")).not.toThrow();
  });
  it("scopes doctors to their own calendar", () => {
    const doc = ctx("doctor", ["appointments.read"], { doctorId: "d1" });
    expect(canAccessAppointment(doc, { branchId: "b1", doctorId: "d1" })).toBe(true);
    expect(canAccessAppointment(doc, { branchId: "b1", doctorId: "d2" })).toBe(false);
    expect(appointmentScope(doc).doctorId).toBe("d1");
  });
  it("scopes members to their branches", () => {
    const r = ctx("receptionist", ["appointments.read"], { branchIds: ["b1"] });
    expect(canAccessAppointment(r, { branchId: "b1", doctorId: "x" })).toBe(true);
    expect(canAccessAppointment(r, { branchId: "b2", doctorId: "x" })).toBe(false);
  });
});

describe("plan guard", () => {
  const ent = (over: Partial<Entitlements> = {}): Entitlements => ({
    planKey: "starter", planName: "Starter", status: "active", trialEndsAt: null, usable: true,
    features: { doctors: { enabled: true, limit: 3 }, custom_domain: { enabled: false, limit: null }, email_reminders: { enabled: true, limit: null } },
    ...over,
  });
  it("enforces numeric limits", () => {
    expect(checkLimit(ent(), "doctors", 2)).toEqual({ ok: true });
    expect(checkLimit(ent(), "doctors", 3)).toMatchObject({ ok: false, reason: "limit_reached", limit: 3 });
  });
  it("blocks disabled features and inactive subscriptions", () => {
    expect(checkLimit(ent(), "custom_domain", 0)).toMatchObject({ ok: false, reason: "feature_disabled" });
    expect(checkLimit(ent({ usable: false }), "doctors", 0)).toMatchObject({ ok: false, reason: "subscription_inactive" });
    expect(checkLimit(ent(), "email_reminders", 10_000)).toEqual({ ok: true });
  });
  it("treats expired trials and canceled subscriptions as unusable", () => {
    const now = new Date("2027-01-10T00:00:00Z");
    expect(isSubscriptionUsable("trialing", new Date("2027-01-11T00:00:00Z"), now)).toBe(true);
    expect(isSubscriptionUsable("trialing", new Date("2027-01-09T00:00:00Z"), now)).toBe(false);
    expect(isSubscriptionUsable("past_due", null, now)).toBe(true);
    expect(isSubscriptionUsable("canceled", null, now)).toBe(false);
  });
});

describe("appointment status machine", () => {
  it("allows only valid transitions", () => {
    expect(canTransition("confirmed", "completed")).toBe(true);
    expect(canTransition("cancelled", "confirmed")).toBe(false);
    // Correcting a recorded outcome is allowed, but only for managers (owner/admin), in both directions.
    expect(canTransition("completed", "no_show", false)).toBe(false);
    expect(canTransition("no_show", "completed", false)).toBe(false);
    expect(canTransition("completed", "no_show", true)).toBe(true);
    expect(canTransition("no_show", "completed", true)).toBe(true);
    expect(canTransition("cancelled", "completed", true)).toBe(false);
  });
});
