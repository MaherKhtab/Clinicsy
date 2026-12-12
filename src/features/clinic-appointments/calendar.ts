import { buildHref } from "@/lib/url";
import { DATE_RE, addDaysISO, localDate, localTime, weekdayOf } from "@/lib/time";
import { minutesOf } from "@/features/clinic-app/time";
import { STATUSES, type ApptStatus } from "./query";

/** Pure helpers of the appointments calendar (workspace look, real backend data). No database access. */

export const VIEWS = ["day", "week", "month"] as const;
export type CalView = (typeof VIEWS)[number];
export type CalQuery = { view: CalView; date: string; doctor: string; branch: string; status: "" | ApptStatus };
type Search = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** The day view is the default, as in the workspace; an empty date means today. */
export function parseCalQuery(sp: Search): CalQuery {
  const date = one(sp.date);
  const status = one(sp.status);
  return {
    view: (VIEWS as readonly string[]).includes(one(sp.view)) ? (one(sp.view) as CalView) : "day",
    date: DATE_RE.test(date) && addDaysISO(date, 0) === date ? date : "",
    doctor: one(sp.doctor), branch: one(sp.branch),
    status: (STATUSES as readonly string[]).includes(status) ? (status as ApptStatus) : "",
  };
}

export const calHref = (base: string, q: CalQuery, change: Partial<CalQuery> = {}) => buildHref(base, q, change, { view: "day" });

export type HourRow = { doctorId: string | null; branchId: string; weekday: number; start: string; end: string; kind: "open" | "break" };
export type Shift = { unset: boolean; shift: [number, number] | null };

/**
 * A doctor's working time on one day, as the slot engine reads it: their own open hours, or — for a doctor with
 * none at all ("unset") — the branch opening hours. Shown as one span from the earliest start to the latest end.
 */
export function shiftOf(rows: HourRow[], doctorId: string, day: string, branchId?: string): Shift {
  const weekday = weekdayOf(day);
  const open = rows.filter((r) => r.kind === "open" && (!branchId || r.branchId === branchId));
  const unset = !rows.some((r) => r.kind === "open" && r.doctorId === doctorId);
  const today = open.filter((r) => r.weekday === weekday && (unset ? r.doctorId === null : r.doctorId === doctorId));
  if (today.length === 0) return { unset, shift: null };
  return { unset, shift: [Math.min(...today.map((r) => minutesOf(r.start))), Math.max(...today.map((r) => minutesOf(r.end)))] };
}

export type CalAppt = { id: string; startsAt: Date; endsAt: Date; status: string; patient: string; service: string };
export type Block = { id: string; start: number; duration: number; status: ApptStatus; patient: string; service: string; lane: number; of: number };

/** One column's appointments on `day` (clinic time, minutes from midnight); overlapping ones share the width in lanes. */
export function blocksFor(appts: CalAppt[], day: string, tz: string): Block[] {
  const list = appts
    .filter((a) => localDate(a.startsAt, tz) === day)
    .map((a) => {
      const start = minutesOf(localTime(a.startsAt, tz));
      return { id: a.id, start, duration: Math.max(15, Math.round((a.endsAt.getTime() - a.startsAt.getTime()) / 60000)), status: a.status as ApptStatus, patient: a.patient, service: a.service, lane: 0, of: 1 };
    })
    .sort((a, b) => a.start - b.start || b.duration - a.duration);
  let cluster: Block[] = [];
  let clusterEnd = -1;
  const close = () => { const of = Math.max(1, ...cluster.map((b) => b.lane + 1)); for (const b of cluster) b.of = of; };
  for (const b of list) {
    if (b.start >= clusterEnd && cluster.length) { close(); cluster = []; }
    const taken = new Set(cluster.filter((x) => x.start + x.duration > b.start).map((x) => x.lane));
    while (taken.has(b.lane)) b.lane++;
    cluster.push(b);
    clusterEnd = Math.max(clusterEnd, b.start + b.duration);
  }
  if (cluster.length) close();
  return list;
}
