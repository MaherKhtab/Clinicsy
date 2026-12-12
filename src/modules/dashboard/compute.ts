import { DATE_RE, addDaysISO, localDate, weekdayOf, zonedToUtc } from "@/lib/time";

/** Pure helpers of the clinic dashboard (spec 2026-12-12-clinic-dashboard-design.md). No database access. */

export const RANGES = ["today", "7d", "30d"] as const;
export type Range = (typeof RANGES)[number];
export const VIEWS = ["day", "week", "month"] as const;
export type View = (typeof VIEWS)[number];

const LENGTH: Record<Range, number> = { today: 1, "7d": 7, "30d": 30 };

export const parseRange = (v: unknown): Range => (RANGES as readonly unknown[]).includes(v) ? (v as Range) : "today";
export const parseView = (v: unknown): View => (VIEWS as readonly unknown[]).includes(v) ? (v as View) : "week";

/** A real calendar date in YYYY-MM-DD form, else the fallback. */
export function parseDay(v: unknown, fallback: string): string {
  if (typeof v !== "string" || !DATE_RE.test(v)) return fallback;
  return addDaysISO(v, 0) === v ? v : fallback;
}

/** Upcoming appointments: from now until the end of the period's last local day. */
export function upcomingBounds(range: Range, now: Date, tz: string): { from: Date; to: Date } {
  return { from: now, to: zonedToUtc(addDaysISO(localDate(now, tz), LENGTH[range]), "00:00", tz) };
}

/** Statistics: the period's local days ending today (inclusive). */
export function statsBounds(range: Range, now: Date, tz: string): { from: Date; to: Date; days: string[] } {
  const today = localDate(now, tz);
  const days = Array.from({ length: LENGTH[range] }, (_, i) => addDaysISO(today, i - LENGTH[range] + 1));
  return { from: zonedToUtc(days[0]!, "00:00", tz), to: zonedToUtc(addDaysISO(today, 1), "00:00", tz), days };
}

export function bucketPerDay(starts: Date[], days: string[], tz: string, today: string) {
  const counts = new Map(days.map((d) => [d, 0]));
  for (const s of starts) {
    const d = localDate(s, tz);
    if (counts.has(d)) counts.set(d, counts.get(d)! + 1);
  }
  return days.map((day) => ({ day, count: counts.get(day)!, future: day > today }));
}

/** Small groups could point to one patient: 1–4 is shown as "few". */
export const mask = (count: number): number | "few" => (count >= 1 && count <= 4 ? "few" : count);

export const ALERT_KINDS = ["doctor_no_hours", "service_no_doctor", "reminder_failed", "website_incomplete", "domain_unverified"] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

export function alertKinds(c: { doctorNoHours: number; serviceNoDoctor: number; reminderFailed: number; websiteIncomplete: boolean; domainUnverified: number }) {
  const counts: Record<AlertKind, number> = {
    doctor_no_hours: c.doctorNoHours,
    service_no_doctor: c.serviceNoDoctor,
    reminder_failed: c.reminderFailed,
    website_incomplete: c.websiteIncomplete ? 1 : 0,
    domain_unverified: c.domainUnverified,
  };
  return ALERT_KINDS.filter((k) => counts[k] > 0).map((kind) => ({ kind, count: counts[kind] }));
}

/** Monday of the week that contains the date. */
const mondayOf = (day: string) => addDaysISO(day, -((weekdayOf(day) + 6) % 7));

export function calendarDays(view: View, anchor: string): string[] {
  if (view === "day") return [anchor];
  if (view === "week") return Array.from({ length: 7 }, (_, i) => addDaysISO(mondayOf(anchor), i));
  const first = `${anchor.slice(0, 8)}01`;
  const last = addDaysISO(`${addDaysISO(first, 32).slice(0, 8)}01`, -1);
  const start = mondayOf(first);
  const end = addDaysISO(mondayOf(last), 6);
  const out: string[] = [];
  for (let d = start; d <= end; d = addDaysISO(d, 1)) out.push(d);
  return out;
}
