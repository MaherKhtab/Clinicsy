import { describe, expect, it } from "vitest";
import {
  alertKinds, bucketPerDay, calendarDays, mask, parseDay, parseRange, parseView, statsBounds, upcomingBounds,
} from "@/modules/dashboard/compute";
import { zonedToUtc } from "@/lib/time";

const TZ = "Europe/Berlin";

describe("dashboard URL state", () => {
  it("falls back to defaults on invalid values", () => {
    expect(parseRange("7d")).toBe("7d");
    expect(parseRange("year")).toBe("today");
    expect(parseRange(undefined)).toBe("today");
    expect(parseView("month")).toBe("month");
    expect(parseView(["day"])).toBe("week");
    expect(parseDay("2026-02-10", "2026-01-01")).toBe("2026-02-10");
    expect(parseDay("10.02.2026", "2026-01-01")).toBe("2026-01-01");
    expect(parseDay("2026-13-45", "2026-01-01")).toBe("2026-01-01");
  });
});

describe("dashboard periods", () => {
  const now = zonedToUtc("2026-03-31", "10:00", TZ);
  it("upcoming runs from now to the end of the last local day of the period", () => {
    expect(upcomingBounds("today", now, TZ)).toEqual({ from: now, to: zonedToUtc("2026-04-01", "00:00", TZ) });
    expect(upcomingBounds("7d", now, TZ).to).toEqual(zonedToUtc("2026-04-07", "00:00", TZ));
    expect(upcomingBounds("30d", now, TZ).to).toEqual(zonedToUtc("2026-04-30", "00:00", TZ));
  });
  it("stats cover the last 7 local days ending today, across a DST change", () => {
    const b = statsBounds("7d", now, TZ);
    expect(b.days).toEqual(["2026-03-25", "2026-03-26", "2026-03-27", "2026-03-28", "2026-03-29", "2026-03-30", "2026-03-31"]);
    expect(b.from).toEqual(zonedToUtc("2026-03-25", "00:00", TZ));
    expect(b.to).toEqual(zonedToUtc("2026-04-01", "00:00", TZ));
    expect(statsBounds("today", now, TZ).days).toEqual(["2026-03-31"]);
    expect(statsBounds("30d", now, TZ).days).toHaveLength(30);
  });
});

describe("dashboard aggregation", () => {
  it("counts starts per local day and flags days after today", () => {
    const days = ["2026-03-30", "2026-03-31", "2026-04-01"];
    const starts = [zonedToUtc("2026-03-30", "23:30", TZ), zonedToUtc("2026-03-31", "00:15", TZ), zonedToUtc("2026-03-31", "09:00", TZ)];
    expect(bucketPerDay(starts, days, TZ, "2026-03-31")).toEqual([
      { day: "2026-03-30", count: 1, future: false },
      { day: "2026-03-31", count: 2, future: false },
      { day: "2026-04-01", count: 0, future: true },
    ]);
  });
  it("masks small groups only between 1 and 4", () => {
    expect([mask(0), mask(1), mask(4), mask(5)]).toEqual([0, "few", "few", 5]);
  });
  it("keeps only the alerts that apply, in the blueprint's order", () => {
    expect(alertKinds({ doctorNoHours: 0, serviceNoDoctor: 2, reminderFailed: 0, websiteIncomplete: true, domainUnverified: 1 })).toEqual([
      { kind: "service_no_doctor", count: 2 },
      { kind: "website_incomplete", count: 1 },
      { kind: "domain_unverified", count: 1 },
    ]);
    expect(alertKinds({ doctorNoHours: 0, serviceNoDoctor: 0, reminderFailed: 0, websiteIncomplete: false, domainUnverified: 0 })).toEqual([]);
  });
});

describe("dashboard calendar days", () => {
  it("covers one day, a Monday-to-Sunday week, or full weeks of the month", () => {
    expect(calendarDays("day", "2026-02-10")).toEqual(["2026-02-10"]);
    const week = calendarDays("week", "2026-02-10");
    expect([week[0], week.at(-1), week.length]).toEqual(["2026-02-09", "2026-02-15", 7]);
    const month = calendarDays("month", "2026-02-10");
    expect(month[0]).toBe("2026-01-26");
    expect(month.length % 7).toBe(0);
    expect(month).toContain("2026-02-28");
    expect(month.at(-1)).toBe("2026-03-01");
  });
});

import { DICTIONARIES } from "@/lib/i18n/dictionaries";
describe("dashboard texts", () => {
  it("use the blueprint's Arabic section headings", () => {
    const ar = DICTIONARIES.ar as Record<string, string>;
    expect(["dash.cards.title", "dash.upcoming.title", "dash.calendar.title", "dash.activity.title", "dash.alerts.title", "dash.stats.title"].map((k) => ar[k]))
      .toEqual(["بطاقات اليوم", "المواعيد القادمة", "التقويم", "نشاط العيادة", "التنبيهات التشغيلية", "الإحصائيات"]);
  });
});
