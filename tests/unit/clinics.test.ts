import { describe, expect, it } from "vitest";
import { actionKinds, createSchema, permissions, profileSchema, type Actor } from "@/features/clinics/contract";
import { createDemoState } from "@/features/clinics/demo-state";
import { filtersSchema, href, queryClinics } from "@/features/clinics/query";
import { applyAction, blockedBy, createClinic } from "@/features/clinics/rules";
import { overviewSchema } from "@/features/overview/contract";
import { demoData, emptyData } from "@/features/overview/demo-data";

const owner: Actor = { name: "Owner", permissions };
const viewer: Actor = { name: "Viewer", permissions: [] };
const fresh = () => createDemoState(demoData);
const find = (params: Record<string, unknown>) => queryClinics(fresh(), filtersSchema.parse(params));
const reason = "سبب واضح للإجراء";

describe("data", () => {
  it("profiles are valid, unique, and refuse patient fields", () => {
    const { profiles } = fresh();
    const all = Object.values(profiles);
    for (const p of all) expect(() => profileSchema.parse(p)).not.toThrow();
    expect(new Set(all.map((p) => p.code)).size).toBe(all.length);
    expect(() => profileSchema.parse({ ...all[0], patients: [] })).toThrow();
  });
  it("does not leak changes into the source data", () => {
    const state = fresh();
    applyAction(state, "c1", "cancel_subscription", reason, owner);
    expect(demoData.subscriptions[0]!.status).toBe("active");
  });
  it("empty data works", () => expect(queryClinics(createDemoState(emptyData), filtersSchema.parse({})).total).toBe(0));
});

describe("search and filters", () => {
  it.each([["lindenhof", "c1"], ["CLN-1002", "c2"], ["verwaltung@clinic-1003", "c3"], ["عيادة الامل", "c15"], ["عيادة الياسمين", "c2"], ["hautarztpraxis", "c14"]])("%s finds %s", (q, id) => {
    expect(find({ q }).rows.map((r) => r.id)).toEqual([id]);
  });
  it("combines filters", () => {
    expect(find({ subscription: "past_due" }).total).toBe(2);
    expect(find({ subscription: "past_due", plan: "starter" }).rows.map((r) => r.id)).toEqual(["c15"]);
    expect(find({ account: "suspended" }).rows.map((r) => r.id)).toEqual(["c15"]);
    expect(find({ from: "2026-11-01", to: "2026-11-21" }).total).toBe(4);
    expect(find({ from: "2026-11-21", to: "2026-11-21" }).total).toBe(1);
  });
  it("account counts add up and ignore the account filter itself", () => {
    const r = find({ account: "closed" });
    expect(Object.values(r.counts).reduce((a, b) => a + b)).toBe(27);
    expect(r.all).toBe(27);
  });
  it("survives nonsense", () => {
    const f = filtersSchema.parse({ q: ["a", "b"], account: "x", from: "2026-99-99", sort: "zz", page: "-4" });
    expect(f).toMatchObject({ q: "a", account: "", from: "", sort: "created", page: 1 });
    expect(find({ page: "999" }).page).toBe(3);
  });
  it("changing a filter returns to the first page", () => {
    expect(href(filtersSchema.parse({ q: "x", page: "2" }), { plan: "starter" })).toBe("/owner/clinics?q=x&plan=starter");
  });
});

describe("safe actions", () => {
  it("nothing is allowed without permission, and nothing is recorded", () => {
    const state = fresh();
    for (const kind of actionKinds) expect(applyAction(state, "c1", kind, reason, viewer)).toBe("permission");
    expect(state.audit).toHaveLength(2);
    expect(state.profiles.c1!.account).toBe("active");
  });
  it("one permission does not grant another", () => {
    const actor: Actor = { name: "Support", permissions: ["clinics.suspend"] };
    expect(blockedBy(fresh(), "c1", "suspend", actor)).toBeNull();
    expect(blockedBy(fresh(), "c1", "delete_data", actor)).toBe("permission");
  });
  it("deletion must follow cancelling then closing", () => {
    const state = fresh();
    expect(applyAction(state, "c1", "delete_data", reason, owner)).toBe("closeFirst");
    expect(applyAction(state, "c1", "close", reason, owner)).toBe("cancelFirst");
    for (const kind of ["cancel_subscription", "close", "delete_data"] as const) expect(applyAction(state, "c1", kind, reason, owner)).toBeNull();
    expect(state.profiles.c1).toMatchObject({ account: "deleted", email: "", staff: [], domain: null });
    expect(state.audit.slice(2).map((a) => [a.kind, a.actor, a.reason])).toEqual([
      ["cancel_subscription", "Owner", reason], ["close", "Owner", reason], ["delete_data", "Owner", reason],
    ]);
    const times = state.audit.slice(2).map((a) => a.at);
    expect([...times].sort()).toEqual(times);
    expect(new Set(times).size).toBe(3);
    expect(() => overviewSchema.parse(state.overview)).not.toThrow();
  });
  it("suspension is reversible and cannot repeat", () => {
    const state = fresh();
    expect(applyAction(state, "c1", "suspend", reason, owner)).toBeNull();
    expect(applyAction(state, "c1", "suspend", reason, owner)).toBe("already");
    expect(applyAction(state, "c1", "reactivate", reason, owner)).toBeNull();
    expect(state.profiles.c1!.account).toBe("active");
  });
  it("unknown clinic", () => expect(blockedBy(fresh(), "nope", "suspend", owner)).toBe("notFound"));
});

describe("create", () => {
  const input = createSchema.parse({ name: " Neue Praxis ", city: "Jena", email: "New@Praxis.example", specialty: "dental", planId: "starter", locale: "de" });
  it("starts on trial with an audit entry", () => {
    const state = fresh();
    const { id } = createClinic(state, input, owner);
    expect(state.profiles[id!]).toMatchObject({ code: "CLN-1028", email: "new@praxis.example", account: "active", site: "draft" });
    expect(state.overview.subscriptions.at(-1)).toMatchObject({ clinicId: id, status: "trialing", paidFrom: null });
    expect(state.audit.at(-1)).toMatchObject({ clinicId: id, kind: "create", actor: "Owner" });
    expect(() => profileSchema.parse(state.profiles[id!])).not.toThrow();
  });
  it("refuses duplicates, unknown plans and missing permission", () => {
    const state = fresh();
    createClinic(state, input, owner);
    expect(createClinic(state, input, owner).error).toBe("emailTaken");
    expect(createClinic(state, { ...input, email: "a@b.example", planId: "gold" }, owner).error).toBe("plan");
    expect(createClinic(state, { ...input, email: "a@b.example" }, viewer).error).toBe("permission");
  });
});
