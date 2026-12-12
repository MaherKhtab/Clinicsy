import { describe, expect, it } from "vitest";
import { blocksFor, calHref, parseCalQuery, shiftOf, type HourRow } from "@/features/clinic-appointments/calendar";

const H = (doctorId: string | null, branchId: string, weekday: number, start: string, end: string, kind: "open" | "break" = "open"): HourRow => ({ doctorId, branchId, weekday, start, end, kind });

describe("appointments calendar URL state", () => {
  it("opens on today's day view and keeps only known values", () => {
    expect(parseCalQuery({})).toEqual({ view: "day", date: "", doctor: "", branch: "", status: "" });
    expect(parseCalQuery({ view: "month", date: "2026-02-30", status: "nope", doctor: "d1" })).toEqual({ view: "month", date: "", doctor: "d1", branch: "", status: "" });
    expect(parseCalQuery({ view: "week", date: "2026-12-14", status: "pending" })).toMatchObject({ view: "week", date: "2026-12-14", status: "pending" });
  });
  it("leaves defaults out of links and keeps the other filters", () => {
    const q = parseCalQuery({ view: "week", doctor: "d1" });
    expect(calHref("/c", q, { view: "day" })).toBe("/c?doctor=d1");
    expect(calHref("/c", q, { date: "2026-12-15" })).toBe("/c?view=week&date=2026-12-15&doctor=d1");
  });
});

describe("a doctor's working hours on the calendar (backend rule: own hours, else the branch's)", () => {
  // 2026-12-14 is a Monday (weekday 1).
  const rows = [H(null, "b1", 1, "09:00:00", "17:00:00"), H(null, "b2", 1, "08:00:00", "14:00:00"), H("d1", "b1", 1, "10:00:00", "15:00:00"), H("d1", "b1", 1, "12:00:00", "13:00:00", "break"), H("d1", "b2", 3, "09:00", "12:00")];
  it("uses the doctor's own open hours for that weekday", () => {
    expect(shiftOf(rows, "d1", "2026-12-14")).toEqual({ unset: false, shift: [600, 900] });
  });
  it("has no shift on a weekday without own hours, and respects the branch filter", () => {
    expect(shiftOf(rows, "d1", "2026-12-15")).toEqual({ unset: false, shift: null });
    expect(shiftOf(rows, "d1", "2026-12-14", "b2")).toEqual({ unset: false, shift: null });
  });
  it("marks a doctor without any own hours as unset, lit with the branch opening hours", () => {
    expect(shiftOf(rows, "d9", "2026-12-14")).toEqual({ unset: true, shift: [480, 1020] });
    expect(shiftOf(rows, "d9", "2026-12-14", "b1")).toEqual({ unset: true, shift: [540, 1020] });
    expect(shiftOf(rows, "d9", "2026-12-13")).toEqual({ unset: true, shift: null });
  });
});

describe("appointment blocks of one column", () => {
  const at = (id: string, from: string, to: string, status = "confirmed") => ({ id, startsAt: new Date(from), endsAt: new Date(to), status, patient: "P", service: "S" });
  it("places blocks in clinic minutes and puts overlapping ones side by side", () => {
    const b = blocksFor([
      at("a", "2026-12-14T07:00:00Z", "2026-12-14T07:30:00Z"), at("b", "2026-12-14T07:15:00Z", "2026-12-14T08:00:00Z"),
      at("c", "2026-12-14T09:00:00Z", "2026-12-14T09:30:00Z"), at("x", "2026-12-15T07:00:00Z", "2026-12-15T07:30:00Z"),
    ], "2026-12-14", "Asia/Damascus");
    expect(b.map((x) => [x.id, x.start, x.duration, x.lane, x.of])).toEqual([["a", 600, 30, 0, 2], ["b", 615, 45, 1, 2], ["c", 720, 30, 0, 1]]);
  });
});
