import { describe, expect, it } from "vitest";
import { allowedActions, apHref, dayRange, filterRows, parseApQuery, type ApRow } from "@/features/clinic-appointments/query";

const TODAY = "2026-12-12";

describe("appointments list URL state", () => {
  it("falls back to defaults and drops a reversed custom range", () => {
    expect(parseApQuery({ period: "year" }).period).toBe("today");
    expect(parseApQuery({ status: "lost", page: "-3" })).toMatchObject({ status: "", page: 1 });
    expect(parseApQuery({ from: "2026-12-20", to: "2026-12-10" })).toMatchObject({ from: "", to: "" });
    expect(parseApQuery({ from: "12.12.2026" }).from).toBe("");
  });
  it("leaves defaults out of links", () => {
    const q = parseApQuery({});
    expect(apHref("/app/x/appointments", q)).toBe("/app/x/appointments");
    expect(apHref("/app/x/appointments", q, { period: "week", status: "pending" })).toBe("/app/x/appointments?period=week&status=pending");
  });
});

describe("appointments list periods", () => {
  it("maps each period to inclusive local days", () => {
    const r = (period: string, extra = {}) => dayRange(parseApQuery({ period, ...extra }), TODAY);
    expect(r("today")).toEqual(["2026-12-12", "2026-12-12"]);
    expect(r("tomorrow")).toEqual(["2026-12-13", "2026-12-13"]);
    expect(r("week")).toEqual(["2026-12-12", "2026-12-18"]);
    expect(r("month")).toEqual(["2026-12-12", "2027-01-10"]);
    expect(r("past")).toEqual(["2025-12-12", "2026-12-11"]);
    expect(r("all")).toEqual(["2025-12-12", "2027-12-12"]);
    expect(r("today", { from: "2026-12-01" })).toEqual(["2026-12-01", "2027-12-12"]);
    expect(r("today", { to: "2026-12-20" })).toEqual(["2025-12-12", "2026-12-20"]);
  });
});

describe("appointments list filtering", () => {
  const row = (id: string, status: string, doctorId: string): ApRow => ({
    id, status, doctorId, startsAt: new Date(), endsAt: null, doctorName: doctorId, serviceName: "S", branchName: "B", patientName: "P",
  });
  const rows = [row("1", "pending", "a"), row("2", "confirmed", "a"), row("3", "confirmed", "b"), row("4", "cancelled", "a")];
  it("counts statuses before the status filter but after the doctor filter", () => {
    const out = filterRows(rows, parseApQuery({ doctor: "a", status: "confirmed" }));
    expect(out.rows.map((r) => r.id)).toEqual(["2"]);
    expect(out.counts).toMatchObject({ pending: 1, confirmed: 1, cancelled: 1, completed: 0, no_show: 0 });
    expect(out.all).toBe(3);
  });
});

describe("appointment actions per role", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  const future = new Date("2026-12-14T09:00:00Z");
  const past = new Date("2026-12-10T09:00:00Z");
  const desk = { update: true, cancel: true, doctorOnly: false, manager: false };
  const doctor = { update: true, cancel: false, doctorOnly: true, manager: false };
  const owner = { update: true, cancel: true, doctorOnly: false, manager: true };
  it("hides confirm, cancel and reschedule from a doctor-only member", () => {
    expect(allowedActions({ status: "pending", startsAt: future }, doctor, now)).toEqual({ confirm: false, complete: false, noShow: false, cancel: false, reschedule: false });
    expect(allowedActions({ status: "confirmed", startsAt: past }, doctor, now)).toMatchObject({ complete: true, noShow: true, cancel: false, reschedule: false });
  });
  it("lets the front desk cancel or move a confirmed appointment, outcomes only after it started", () => {
    expect(allowedActions({ status: "confirmed", startsAt: future }, desk, now)).toEqual({ confirm: false, complete: false, noShow: false, cancel: true, reschedule: true });
    expect(allowedActions({ status: "pending", startsAt: future }, desk, now)).toMatchObject({ confirm: true, cancel: true });
  });
  it("lets only managers correct a recorded outcome", () => {
    expect(allowedActions({ status: "completed", startsAt: past }, owner, now).noShow).toBe(true);
    expect(allowedActions({ status: "completed", startsAt: past }, desk, now).noShow).toBe(false);
    expect(allowedActions({ status: "cancelled", startsAt: future }, owner, now)).toEqual({ confirm: false, complete: false, noShow: false, cancel: false, reschedule: false });
  });
});

describe("review fixes: slots and branch clock", () => {
  it("drops slots that already started", async () => {
    const { futureSlots } = await import("@/features/clinic-appointments/query");
    const now = new Date("2026-12-12T10:20:00Z");
    const slots = [{ start: "2026-12-12T09:00:00Z", doctorId: "d" }, { start: "2026-12-12T10:20:00Z", doctorId: "d" }, { start: "2026-12-12T11:00:00Z", doctorId: "d" }];
    expect(futureSlots(slots, now).map((s) => s.start)).toEqual(["2026-12-12T11:00:00Z"]);
  });
  it("uses the selected branch's timezone and local day", async () => {
    const { branchClock } = await import("@/features/clinic-appointments/query");
    const branches = [{ id: "a", timezone: "Europe/Berlin" }, { id: "b", timezone: "Pacific/Kiritimati" }];
    const now = new Date("2026-12-12T20:00:00Z"); // Berlin 21:00 on the 12th, Kiritimati 10:00 on the 13th
    expect(branchClock(branches, "a", now)).toEqual({ timezone: "Europe/Berlin", today: "2026-12-12" });
    expect(branchClock(branches, "b", now)).toEqual({ timezone: "Pacific/Kiritimati", today: "2026-12-13" });
    expect(branchClock(branches, "missing", now).timezone).toBe("Europe/Berlin");
  });
});

describe("review fixes: booking error messages", () => {
  it("has specific messages for a past or missing slot", async () => {
    const { formMessages } = await import("@/lib/i18n/messages");
    const m = formMessages({ t: (k: string) => k } as never);
    expect(m.errors.in_past).toBe("error.in_past");
    expect(m.errors.slot_required).toBe("error.slot_required");
  });
});
