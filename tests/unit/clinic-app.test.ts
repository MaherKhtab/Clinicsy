import { describe, expect, it } from "vitest";
import { activity, alerts, dayColumns, monthDays, scope, shortName, stats, todayCards, toRow, upcoming, weekMatrix } from "@/features/clinic-app/compute";
import { can, hasBreakdown, workspaceSchema } from "@/features/clinic-app/contract";
import { createDemoWorkspace, memberships } from "@/features/clinic-app/demo";
import { dashboardHref, dashboardQuery } from "@/features/clinic-app/query";
import { addMonths, monthGrid, weekday } from "@/features/clinic-app/time";
import ar from "../../messages/app/ar.json";
import de from "../../messages/app/de.json";
import en from "../../messages/app/en.json";

const make = () => createDemoWorkspace("c3");
const all = { doctor: "", branch: "", status: "" } as const;

describe("demo data", () => {
  it.each(memberships)("$clinicId matches the contract, without overlaps or future bookings", ({ clinicId }) => {
    const w = workspaceSchema.parse(createDemoWorkspace(clinicId));
    for (const a of w.appointments) {
      expect(a.createdAt <= w.now && a.createdAt.slice(0, 10) <= a.day).toBe(true);
      expect(w.services.find((s) => s.id === a.serviceId)!.doctorIds).toContain(a.doctorId);
      expect(w.appointments.some((b) => b !== a && b.day === a.day && b.doctorId === a.doctorId && b.start < a.start + a.duration && a.start < b.start + b.duration)).toBe(false);
    }
  });
});

describe("today", () => {
  it("adds up and agrees with the table and the calendar", () => {
    const w = make();
    const c = todayCards(w);
    expect(c.total).toBe(c.completed + c.confirmed + c.pending + c.noShow);
    expect(upcoming(w, "today")).toHaveLength(c.upcoming);
    const month = monthDays(w, "2026-11-30", all).find((d) => d.day === "2026-11-30")!;
    expect([month.shown, month.cancelled]).toEqual([c.total, c.cancelled]);
    expect(weekMatrix(w, "2026-11-30", all).days[0]!.shown).toBe(c.total);
    expect(dayColumns(w, "2026-11-30", all).flatMap((x) => x.rows)).toHaveLength(c.total + c.cancelled);
  });
});

describe("privacy and roles", () => {
  it("shortens names and leaks no phone or patient id to rows or stats", () => {
    expect(shortName("Anna Berger")).toBe("Anna B.");
    expect(shortName("منى الأحمد")).toBe("منى أ.");
    const w = make();
    const row = toRow(w, w.appointments[0]!);
    expect(Object.keys(row)).not.toContain("patientId");
    const out = JSON.stringify([row, stats(w, "30d"), activity(w, "30d")]);
    for (const [id, p] of Object.entries(w.patients)) for (const secret of [p.name, p.phone, `"${id}"`]) expect(out).not.toContain(secret);
  });
  it("limits a doctor to own appointments, and statistics to managers", () => {
    const w = createDemoWorkspace("c8");
    expect(new Set(scope(w, memberships[3]!).appointments.map((a) => a.doctorId))).toEqual(new Set(["c8-d1"]));
    expect([can.stats("receptionist"), can.stats("doctor"), can.stats("owner"), can.book("doctor")]).toEqual([false, false, true, false]);
    expect([hasBreakdown("starter"), hasBreakdown("professional"), hasBreakdown(undefined)]).toEqual([false, true, false]);
  });
});

it("alerts follow the data and vanish when fixed", () => {
  const w = make();
  expect(alerts(w).map((a) => a.kind)).toEqual(["hours", "service", "reminder", "site", "domain"]);
  w.doctors[4]!.hours = w.doctors[0]!.hours;
  w.services[5]!.doctorIds = ["c3-d1"];
  w.failedReminders = [];
  w.site = { ...w.site, missing: [], domain: { host: "x.example", status: "verified" } };
  expect(alerts(w)).toEqual([]);
});

it("calendar maths and url state", () => {
  expect(weekday("2026-11-30")).toBe(0);
  expect(monthGrid("2026-11-15")).toHaveLength(42);
  expect(monthGrid("2027-02-10")).toHaveLength(28);
  expect([addMonths("2026-01-31", 1), addMonths("2026-12-15", 1), addMonths("2026-01-15", -1)]).toEqual(["2026-02-28", "2027-01-15", "2025-12-15"]);
  const q = dashboardQuery.parse({ view: "nonsense", range: ["30d"], date: "2026-99-99", status: "x" });
  expect(q).toEqual({ range: "30d", view: "day", date: "", doctor: "", branch: "", status: "" });
  expect(dashboardHref(q, { view: "week" })).toBe("/workspace/dashboard?range=30d&view=week");
});

it("has the same texts in the three languages", () => {
  const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [p + k]));
  expect(keys(en)).toEqual(keys(ar));
  expect(keys(de)).toEqual(keys(ar));
});
