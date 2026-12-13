import { describe, expect, it } from "vitest";
import {
  branchNow, branchShift, doctorBranchIds, doctorShift, doctorFigures, finPeriod, inviteState, isOpenAt, permGroup, pickView, revenueOf,
} from "@/features/clinic-manage/compute";

const TZ = "UTC";
const NOW = new Date("2026-12-13T10:00:00Z"); // a Sunday
const appt = (o: { at: string; status: string; doctorId?: string; serviceId?: string; branchId?: string }) => ({
  startsAt: new Date(o.at), status: o.status, doctorId: o.doctorId ?? "d1", serviceId: o.serviceId ?? "s1", branchId: o.branchId ?? "b1",
  serviceName: o.serviceId ?? "s1", doctorName: o.doctorId ?? "d1", branchName: o.branchId ?? "b1",
});
const hours = [
  { doctorId: null, branchId: "b1", weekday: 0, start: "09:00", end: "17:00", kind: "open" as const },
  { doctorId: null, branchId: "b2", weekday: 0, start: "10:00", end: "14:00", kind: "open" as const },
  { doctorId: null, branchId: "b1", weekday: 0, start: "12:00", end: "13:00", kind: "break" as const },
  { doctorId: "d1", branchId: "b2", weekday: 1, start: "09:00", end: "12:00", kind: "open" as const },
];

describe("management helpers", () => {
  it("picks a known view or the fallback", () => {
    expect(pickView({ view: "inactive" }, ["active", "inactive", "all"], "active")).toBe("inactive");
    expect(pickView({ view: ["x"] }, ["active", "inactive", "all"], "active")).toBe("active");
  });
  it("counts a doctor's appointments today, in the next 7 days, and completed / no-show in the last 30", () => {
    const list = [
      appt({ at: "2026-12-13T09:00:00Z", status: "completed" }),
      appt({ at: "2026-12-13T15:00:00Z", status: "confirmed" }),
      appt({ at: "2026-12-16T09:00:00Z", status: "pending" }),
      appt({ at: "2026-12-25T09:00:00Z", status: "confirmed" }),
      appt({ at: "2026-12-01T09:00:00Z", status: "no_show" }),
      appt({ at: "2026-12-14T09:00:00Z", status: "cancelled" }),
      appt({ at: "2026-12-13T16:00:00Z", status: "confirmed", doctorId: "d2" }),
    ];
    const f = doctorFigures(list, "d1", NOW, TZ);
    expect(f).toMatchObject({ today: 2, week: 1, done30: 1, noShow30: 1 });
    expect(f.next?.toISOString()).toBe("2026-12-13T15:00:00.000Z");
  });
  it("reads a branch's opening span for a weekday and whether it is open at a time", () => {
    expect(branchShift(hours, "b1", 0)).toEqual(["09:00", "17:00"]);
    expect(branchShift(hours, "b1", 5)).toBeNull();
    expect(isOpenAt(hours, "b1", 0, "12:30")).toBe(false); // break
    expect(isOpenAt(hours, "b1", 0, "10:00")).toBe(true);
    expect(isOpenAt(hours, "b1", 0, "17:00")).toBe(false);
  });
  it("tells whether a branch is open now in its own time zone, with today's span", () => {
    expect(branchNow(hours, "b1", NOW, "UTC")).toEqual({ open: true, shift: ["09:00", "17:00"] });
    expect(branchNow(hours, "b1", NOW, "Asia/Tokyo")).toEqual({ open: false, shift: ["09:00", "17:00"] }); // 19:00 Sunday there
    expect(branchNow(hours, "b1", new Date("2026-12-14T10:00:00Z"), "UTC")).toEqual({ open: false, shift: null });
  });
  it("gives a doctor's own span at a branch on a weekday, or the branch's when they have no own hours", () => {
    expect(doctorShift(hours, "d1", "b2", 1)).toEqual(["09:00", "12:00"]);
    expect(doctorShift(hours, "d1", "b2", 0)).toBeNull();
    expect(doctorShift(hours, "d9", "b2", 0)).toEqual(["10:00", "14:00"]);
  });
  it("lists where a doctor works: their own branches, or every branch with hours when they have none", () => {
    expect(doctorBranchIds(hours, "d1")).toEqual({ unset: false, ids: ["b2"] });
    expect(doctorBranchIds(hours, "d9")).toEqual({ unset: true, ids: ["b1", "b2"] });
  });
  it("tells an invitation's state", () => {
    const base = { expiresAt: new Date("2026-12-20T00:00:00Z"), acceptedAt: null, revokedAt: null };
    expect(inviteState(base, NOW)).toBe("pending");
    expect(inviteState({ ...base, acceptedAt: new Date() }, NOW)).toBe("accepted");
    expect(inviteState({ ...base, revokedAt: new Date() }, NOW)).toBe("revoked");
    expect(inviteState({ ...base, expiresAt: new Date("2026-12-01T00:00:00Z") }, NOW)).toBe("expired");
  });
  it("groups permissions by area", () => {
    expect(permGroup("appointments.cancel")).toBe("appointments");
    expect(permGroup("doctors.manage")).toBe("clinic");
    expect(permGroup("website.publish")).toBe("website");
    expect(permGroup("audit.read")).toBe("admin");
  });
  it("gives the finance periods as [first day, day after the last]", () => {
    expect(finPeriod("month", "2026-12-13")).toEqual(["2026-12-01", "2027-01-01"]);
    expect(finPeriod("last", "2026-12-13")).toEqual(["2026-11-01", "2026-12-01"]);
    expect(finPeriod("q", "2026-12-13")).toEqual(["2026-09-15", "2026-12-14"]);
    expect(finPeriod("year", "2026-12-13")).toEqual(["2026-01-01", "2027-01-01"]);
  });
  it("estimates revenue from completed appointments and prices, with expected, lost and unpriced parts", () => {
    const prices = new Map<string, number | null>([["s1", 5000], ["s2", 12000], ["s3", null]]);
    const r = revenueOf([
      appt({ at: "2026-12-02T09:00:00Z", status: "completed" }),
      appt({ at: "2026-12-02T11:00:00Z", status: "completed", serviceId: "s2", doctorId: "d2" }),
      appt({ at: "2026-12-03T09:00:00Z", status: "completed", serviceId: "s3" }),
      appt({ at: "2026-12-04T09:00:00Z", status: "no_show", serviceId: "s2" }),
      appt({ at: "2026-12-05T09:00:00Z", status: "cancelled" }),
      appt({ at: "2026-12-20T09:00:00Z", status: "confirmed", serviceId: "s2" }),
      appt({ at: "2026-12-10T09:00:00Z", status: "confirmed" }), // past and not marked: neither earned nor expected
    ], prices, NOW, TZ);
    expect(r).toMatchObject({ earned: 17000, completed: 3, unpriced: 1, expected: 12000, expectedN: 1, noShow: 12000, noShowN: 1, cancel: 5000, cancelN: 1 });
    expect(r.byService.map((x) => [x.key, x.cents, x.n])).toEqual([["s2", 12000, 1], ["s1", 5000, 1]]);
    expect(r.byDoctor.map((x) => x.key)).toEqual(["d2", "d1"]);
    expect(r.daily.get("2026-12-02")).toBe(17000);
  });
});
