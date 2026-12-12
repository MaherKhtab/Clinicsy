import { buildHref } from "@/lib/url";
import { DATE_RE, addDaysISO, localDate } from "@/lib/time";

/** Pure helpers of the appointments pages (spec 2026-12-12-clinic-appointments-design.md). No database access. */

export const STATUSES = ["pending", "confirmed", "completed", "cancelled", "no_show"] as const;
export type ApptStatus = (typeof STATUSES)[number];
export const PERIODS = ["today", "tomorrow", "week", "month", "past", "all"] as const;
export type Period = (typeof PERIODS)[number];
export const PAGE_SIZE = 15;

export type ApQuery = { period: Period; from: string; to: string; doctor: string; service: string; branch: string; status: "" | ApptStatus; page: number };
type Search = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const day = (v: string) => (DATE_RE.test(v) && addDaysISO(v, 0) === v ? v : "");
const pick = <T extends string>(list: readonly T[], v: string, fallback: T): T => ((list as readonly string[]).includes(v) ? (v as T) : fallback);

export function parseApQuery(sp: Search): ApQuery {
  let from = day(one(sp.from));
  let to = day(one(sp.to));
  if (from && to && from > to) from = to = "";
  const page = Number.parseInt(one(sp.page), 10);
  return {
    period: pick(PERIODS, one(sp.period), "today"), from, to,
    doctor: one(sp.doctor), service: one(sp.service), branch: one(sp.branch),
    status: pick<"" | ApptStatus>(["", ...STATUSES], one(sp.status), ""),
    page: Number.isFinite(page) && page >= 1 ? page : 1,
  };
}

/** Link with some state changed; defaults are left out and the page resets unless given. */
export const apHref = (base: string, q: ApQuery, change: Partial<ApQuery> = {}) => buildHref(base, q, change, { period: "today" });

/** Inclusive clinic-local days of the list. A typed range wins over the period; open ends reach one year. */
export function dayRange(q: ApQuery, today: string): [from: string, to: string] {
  const yearBack = addDaysISO(today, -365);
  const yearAhead = addDaysISO(today, 365);
  if (q.from || q.to) return [q.from || yearBack, q.to || yearAhead];
  switch (q.period) {
    case "today": return [today, today];
    case "tomorrow": return [addDaysISO(today, 1), addDaysISO(today, 1)];
    case "week": return [today, addDaysISO(today, 6)];
    case "month": return [today, addDaysISO(today, 29)];
    case "past": return [yearBack, addDaysISO(today, -1)];
    case "all": return [yearBack, yearAhead];
  }
}

export type ApRow = {
  id: string; startsAt: Date; endsAt: Date | null; status: string; doctorId: string;
  doctorName: string; serviceName: string; branchName: string; patientName: string;
  patientId?: string; serviceId?: string; branchId?: string;
};

export function filterRows(rows: ApRow[], q: ApQuery) {
  const base = rows.filter((r) => (!q.doctor || r.doctorId === q.doctor) && (!q.service || r.serviceId === q.service) && (!q.branch || r.branchId === q.branch));
  const counts = Object.fromEntries(STATUSES.map((s) => [s, base.filter((r) => r.status === s).length])) as Record<ApptStatus, number>;
  return { rows: base.filter((r) => !q.status || r.status === q.status), counts, all: base.length };
}

/** Mirrors the backend rules (appointments/service.ts STATUS_TRANSITIONS, cancelByStaff, rescheduleByStaff). */
export function allowedActions(
  a: { status: string; startsAt: Date },
  who: { update: boolean; cancel: boolean; doctorOnly: boolean; manager: boolean },
  now: Date,
) {
  const active = a.status === "pending" || a.status === "confirmed";
  const started = a.startsAt.getTime() <= now.getTime();
  const desk = !who.doctorOnly;
  return {
    confirm: who.update && desk && a.status === "pending",
    complete: who.update && started && (a.status === "confirmed" || (a.status === "no_show" && who.manager)),
    noShow: who.update && started && (a.status === "confirmed" || (a.status === "completed" && who.manager)),
    cancel: who.cancel && desk && active,
    reschedule: who.update && desk && active,
  };
}

/** Slots that have not started yet (the staff slots endpoint also returns today's past starts). */
export const futureSlots = <S extends { start: string }>(slots: S[], now: Date): S[] => slots.filter((s) => new Date(s.start).getTime() > now.getTime());

/** Timezone and local day of the selected branch (first branch when the id is unknown). */
export function branchClock(branches: { id: string; timezone: string }[], id: string, now: Date): { timezone: string; today: string } {
  const timezone = (branches.find((b) => b.id === id) ?? branches[0])?.timezone ?? "UTC";
  return { timezone, today: localDate(now, timezone) };
}

/** The zone's offset from UTC in minutes at that instant (summer time included), for "UTC+3"-style labels. */
export function offsetMinutes(at: Date, tz: string): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

/** The sidebar's "appointment details": the first pending or confirmed appointment that has not started yet. */
export function nextUpcoming<R extends { startsAt: Date; status: string }>(rows: R[], now: Date): R | undefined {
  return rows
    .filter((r) => (r.status === "pending" || r.status === "confirmed") && r.startsAt.getTime() > now.getTime())
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0];
}

export type SlotOption = { value: string; label: string };

/** Free times as the workspace shows them: "HH:mm" in the branch's zone, before and after noon. Value "<ISO>|<doctor>". */
export function groupSlots(slots: { start: string; doctorId: string | null }[], tz: string): { morning: SlotOption[]; afternoon: SlotOption[] } {
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const all = slots.map((s) => ({ value: `${s.start}|${s.doctorId ?? ""}`, label: fmt.format(new Date(s.start)) }));
  return { morning: all.filter((s) => s.label < "12:00"), afternoon: all.filter((s) => s.label >= "12:00") };
}

/** "Phone ending in 0331": the last four digits, never the whole number. */
export const phoneEnd = (phone: string | null | undefined) => (phone ?? "").replace(/\D/g, "").slice(-4);
