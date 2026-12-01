import { describe, expect, it } from "vitest";
import { addMonths, buildBilling, canActivate, paymentState } from "@/features/billing/model";
import { planSpecs } from "@/features/billing/plans";
import { invoiceFilters, paymentFilters, queryInvoices, queryPayments, querySubscriptions, subscriptionFilters } from "@/features/billing/query";
import { permissions } from "@/features/clinics/contract";
import { createDemoState } from "@/features/clinics/demo-state";
import { applyAction } from "@/features/clinics/rules";
import { demoData, emptyData } from "@/features/overview/demo-data";
import { computeOverview } from "@/features/overview/metrics";
import { buildHref } from "@/lib/url";

const state = createDemoState(demoData);
const billing = buildBilling(state);
const event = { id: "evt", verifiedAt: "2026-01-01T00:00:00Z" };
const owner = { name: "Owner", permissions };

describe("payment confirmation", () => {
  it("only a verified provider event activates", () => {
    expect(canActivate({ outcome: "succeeded", event })).toBe(true);
    expect(canActivate({ outcome: "succeeded", event: null })).toBe(false);
    expect(canActivate({ outcome: "returned", event: null })).toBe(false);
    expect(canActivate({ outcome: "returned", event })).toBe(false);
    expect(canActivate({ outcome: "failed", event })).toBe(false);
  });
  it("a customer who merely returned stays on trial with an unpaid invoice", () => {
    const s = billing.subscriptions.find((x) => x.clinicId === "c24")!;
    expect(s).toMatchObject({ status: "trialing", payment: "awaiting" });
    expect(s.invoices.map((i) => i.status)).toEqual(["awaiting"]);
  });
  it("every paid subscription has a confirmed payment, and no other does", () => {
    for (const s of billing.subscriptions) {
      const confirmed = s.invoices.flatMap((i) => i.payments).some(canActivate);
      expect(confirmed, s.id).toBe(demoData.subscriptions.find((x) => x.id === s.id)!.paidFrom !== null);
    }
  });
});

describe("invoices", () => {
  it("ids, numbers and references are unique", () => {
    for (const pick of [(i: (typeof billing.invoices)[0]) => i.id, (i: (typeof billing.invoices)[0]) => i.number]) expect(new Set(billing.invoices.map(pick)).size).toBe(billing.invoices.length);
    expect(new Set(billing.payments.map((p) => p.reference)).size).toBe(billing.payments.length);
  });
  it("net plus tax equals the total, and undetermined tax is never shown as zero", () => {
    for (const i of billing.invoices) {
      if (i.tax.treatment === "undetermined") expect(i.tax).toMatchObject({ rate: null, taxCents: null });
      else expect(i.tax.netCents + i.tax.taxCents!).toBe(i.totalCents);
    }
  });
  it("status agrees with the payments behind it", () => {
    for (const i of billing.invoices) {
      const states = i.payments.map(paymentState);
      expect(states.includes("confirmed"), i.number).toBe(i.status === "paid" || i.status === "refunded");
      expect(i.refunds.reduce((n, r) => n + r.amountCents, 0)).toBe(i.status === "refunded" ? i.totalCents : 0);
      expect(i.events.every((e) => e.at <= state.overview.source.asOf)).toBe(true);
    }
  });
  it("agrees with Overview on what needs handling and what was refunded", () => {
    const o = computeOverview(state.overview, "12m");
    const open = billing.invoices.filter((i) => i.status === "failed" || i.status === "overdue");
    expect(open.map((i) => i.id).sort()).toEqual(o.invoices.map((i) => i.id).sort());
    expect(billing.invoices.flatMap((i) => i.refunds).reduce((n, r) => n + r.amountCents, 0)).toBe(o.revenue.refunded.get("EUR"));
  });
});

describe("subscriptions", () => {
  it("running periods end after today, late ones have already ended", () => {
    for (const s of billing.subscriptions) {
      const future = s.endsAt > state.overview.source.asOf;
      expect(future, `${s.id} ${s.endsAt}`).toBe(s.status === "active" || s.status === "trialing");
    }
  });
  it("failed attempts are listed newest first", () => {
    const s = billing.subscriptions.find((x) => x.clinicId === "c9")!;
    expect(s.failedAttempts).toHaveLength(3);
    expect(s.failedAttempts[0]!.at > s.failedAttempts[2]!.at).toBe(true);
  });
  it("month arithmetic keeps month ends", () => {
    expect(addMonths("2026-01-31T09:00:00Z", 1)).toBe("2026-02-28T09:00:00.000Z");
    expect(addMonths("2026-03-31T09:00:00Z", 8)).toBe("2026-11-30T09:00:00.000Z");
  });
  it("an admin cancellation shows who and why", () => {
    const changed = createDemoState(demoData);
    applyAction(changed, "c1", "cancel_subscription", "طلب مكتوب من العيادة", owner);
    expect(buildBilling(changed).subscriptions[0]).toMatchObject({ status: "canceled", ended: true, canceledBy: { actor: "Owner", reason: "طلب مكتوب من العيادة" } });
  });
  it("invoices survive deletion without the clinic's name", () => {
    const changed = createDemoState(demoData);
    for (const k of ["cancel_subscription", "close", "delete_data"] as const) applyAction(changed, "c1", k, "طلب مكتوب من العيادة", owner);
    const s = buildBilling(changed).subscriptions[0];
    expect(s!.clinicName).toBe("CLN-1001");
    expect(s!.invoices.length).toBeGreaterThan(0);
  });
});

describe("plans", () => {
  it("cover every sold plan at the price clinics actually pay", () => {
    for (const s of demoData.subscriptions) {
      const p = planSpecs.find((x) => x.id === s.planId)!;
      expect(s.amountCents).toBe(s.interval === "year" ? p.yearlyCents : p.monthlyCents);
    }
  });
  it("versions are newest first and unused plans are the stopped ones", () => {
    for (const p of planSpecs) expect(p.versions.map((v) => v.version)).toEqual([...p.versions.map((v) => v.version)].sort((a, b) => b - a));
    expect(planSpecs.filter((p) => p.status === "stopped").map((p) => p.id)).toEqual(["basic"]);
  });
});

describe("filters", () => {
  const inv = (o: object) => queryInvoices(state, billing, invoiceFilters.parse(o));
  it("find invoices by number, customer and provider reference", () => {
    expect(inv({ q: "CL-2026-0412" }).rows.map((i) => i.id)).toEqual(["i1"]);
    expect(inv({ q: "pi_demo_i1_3" }).total).toBe(1);
    expect(inv({ q: "الامل", status: "overdue" }).total).toBe(2);
    expect(inv({ from: "2026-11-29", to: "2026-11-29" }).rows.map((i) => i.id)).toContain("i4");
  });
  it("filter payments and subscriptions", () => {
    expect(queryPayments(state, billing, paymentFilters.parse({ state: "awaiting" })).total).toBe(1);
    expect(queryPayments(state, billing, paymentFilters.parse({ state: "failed" })).total).toBe(5);
    expect(querySubscriptions(billing, subscriptionFilters.parse({ payment: "late" })).total).toBe(2);
    expect(querySubscriptions(billing, subscriptionFilters.parse({ interval: "year" })).total).toBe(2);
  });
  it("ignore nonsense and reset the page", () => {
    expect(invoiceFilters.parse({ status: "x", from: "99", page: "0" })).toMatchObject({ status: "", from: "", page: 1 });
    expect(inv({ page: "999" }).page).toBe(inv({}).pages);
    expect(buildHref("/x", { q: "a", page: 3 }, { status: "paid" })).toBe("/x?q=a&status=paid");
  });
  it("empty data", () => {
    const e = createDemoState(emptyData);
    expect(buildBilling(e)).toEqual({ subscriptions: [], invoices: [], payments: [] });
  });
});
