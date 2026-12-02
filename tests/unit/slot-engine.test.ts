import { describe, expect, it } from "vitest";
import { computeSlots, intersect, normalize, subtract, type SlotQuery, type WeeklyRule } from "@/modules/availability/engine";
import { zonedToUtc } from "@/lib/time";

const TZ = "Europe/Berlin";
const weekdays = (start: string, end: string, kind: "open" | "break" = "open"): WeeklyRule[] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: start, endTime: end, kind }));

function q(over: Partial<SlotQuery> = {}): SlotQuery {
  return {
    date: "2027-03-10", // Wednesday
    timezone: TZ,
    branchHours: weekdays("09:00", "12:00"),
    doctorHours: [],
    exceptions: [],
    busy: [],
    durationMinutes: 30,
    bufferMinutes: 0,
    stepMinutes: 30,
    now: new Date("2027-01-01T00:00:00Z"),
    leadMinutes: 0,
    ...over,
  };
}
const hhmm = (d: Date, tz = TZ) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d);

describe("interval algebra", () => {
  it("normalizes overlapping intervals", () => {
    expect(normalize([{ start: 5, end: 10 }, { start: 0, end: 6 }, { start: 20, end: 30 }])).toEqual([{ start: 0, end: 10 }, { start: 20, end: 30 }]);
  });
  it("intersects", () => {
    expect(intersect([{ start: 0, end: 10 }], [{ start: 5, end: 15 }])).toEqual([{ start: 5, end: 10 }]);
  });
  it("subtracts holes", () => {
    expect(subtract([{ start: 0, end: 10 }], [{ start: 3, end: 5 }])).toEqual([{ start: 0, end: 3 }, { start: 5, end: 10 }]);
  });
});

describe("computeSlots", () => {
  it("generates slots inside opening hours (local time, stored as UTC)", () => {
    const slots = computeSlots(q());
    expect(slots.map((s) => hhmm(s))).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
    // 09:00 Berlin in March (CET, UTC+1) = 08:00Z
    expect(slots[0]!.toISOString()).toBe("2027-03-10T08:00:00.000Z");
  });

  it("removes breaks", () => {
    const slots = computeSlots(q({ branchHours: [...weekdays("09:00", "12:00"), ...weekdays("10:00", "11:00", "break")] }));
    expect(slots.map((s) => hhmm(s))).toEqual(["09:00", "09:30", "11:00", "11:30"]);
  });

  it("intersects branch hours with the doctor's personal schedule", () => {
    const slots = computeSlots(q({ doctorHours: weekdays("10:30", "15:00") }));
    expect(slots.map((s) => hhmm(s))).toEqual(["10:30", "11:00", "11:30"]);
  });

  it("removes existing appointments including their buffer", () => {
    const busyStart = zonedToUtc("2027-03-10", "10:00", TZ).getTime();
    const slots = computeSlots(q({ busy: [{ start: busyStart, end: busyStart + 45 * 60_000 }] })); // 10:00–10:45 blocked
    expect(slots.map((s) => hhmm(s))).toEqual(["09:00", "09:30", "11:00", "11:30"]);
  });

  it("requires duration + own buffer to fit", () => {
    const slots = computeSlots(q({ durationMinutes: 30, bufferMinutes: 15 }));
    expect(slots.map((s) => hhmm(s))).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00"]);
  });

  it("applies closures (vacation) and extra openings", () => {
    const closed = computeSlots(q({ exceptions: [{ startsAt: zonedToUtc("2027-03-10", "00:00", TZ), endsAt: zonedToUtc("2027-03-11", "00:00", TZ), kind: "closed", doctorScoped: true }] }));
    expect(closed).toEqual([]);
    const extra = computeSlots(q({ exceptions: [{ startsAt: zonedToUtc("2027-03-10", "14:00", TZ), endsAt: zonedToUtc("2027-03-10", "15:00", TZ), kind: "open", doctorScoped: false }] }));
    expect(extra.map((s) => hhmm(s))).toContain("14:30");
  });

  it("enforces minimum lead time", () => {
    const now = zonedToUtc("2027-03-10", "09:40", TZ);
    const slots = computeSlots(q({ now, leadMinutes: 60 }));
    expect(slots.map((s) => hhmm(s))).toEqual(["11:00", "11:30"]);
  });

  it("is closed on days without rules", () => {
    expect(computeSlots(q({ branchHours: [{ weekday: 1, startTime: "09:00", endTime: "12:00", kind: "open" }] }))).toEqual([]);
  });

  it("handles DST spring-forward day correctly (Berlin 2027-03-28)", () => {
    const slots = computeSlots(q({ date: "2027-03-28", branchHours: weekdays("01:00", "04:00"), stepMinutes: 60, durationMinutes: 60 }));
    // 02:00–03:00 local does not exist; wall-clock 01:00, 03:00 remain (UTC 00:00, 01:00)
    expect(slots.map((s) => s.toISOString())).toEqual(["2027-03-28T00:00:00.000Z", "2027-03-28T01:00:00.000Z"]);
    expect(slots.map((s) => hhmm(s))).toEqual(["01:00", "03:00"]);
  });

  it("works for non-European time zones (Riyadh, UTC+3, no DST)", () => {
    const slots = computeSlots(q({ timezone: "Asia/Riyadh" }));
    expect(slots[0]!.toISOString()).toBe("2027-03-10T06:00:00.000Z");
  });
});
