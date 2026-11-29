/**
 * Pure slot engine (no I/O). All arithmetic is on UTC epoch milliseconds; wall-clock rules are
 * converted with the branch timezone, so DST transitions are handled by the tz database.
 *
 *   available = (branch open ∩ doctor open) − breaks − closed exceptions + open exceptions
 *               − (existing appointments expanded by their buffer)
 *   slot ok  ⇔  [start, start + duration + buffer) ⊆ available  ∧  start ≥ now + lead time
 */
import { addDaysISO, weekdayOf, zonedToUtc } from "@/lib/time";

export interface Interval { start: number; end: number }

export interface WeeklyRule { weekday: number; startTime: string; endTime: string; kind: "open" | "break" }
export interface ExceptionRule { startsAt: Date; endsAt: Date; kind: "closed" | "open"; doctorScoped: boolean }

export interface SlotQuery {
  /** local calendar date in the branch timezone, YYYY-MM-DD */
  date: string;
  timezone: string;
  branchHours: WeeklyRule[];
  doctorHours: WeeklyRule[];
  exceptions: ExceptionRule[];
  /** existing active appointments of the doctor: [starts_at, blocked_until) */
  busy: Interval[];
  durationMinutes: number;
  bufferMinutes: number;
  stepMinutes: number;
  now: Date;
  leadMinutes: number;
}

const MIN = 60_000;

export function normalize(list: Interval[]): Interval[] {
  const sorted = list.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const cur of sorted) {
    const last = out[out.length - 1];
    if (last && cur.start <= last.end) last.end = Math.max(last.end, cur.end);
    else out.push({ ...cur });
  }
  return out;
}

export function intersect(a: Interval[], b: Interval[]): Interval[] {
  const A = normalize(a), B = normalize(b), out: Interval[] = [];
  let i = 0, j = 0;
  while (i < A.length && j < B.length) {
    const s = Math.max(A[i]!.start, B[j]!.start);
    const e = Math.min(A[i]!.end, B[j]!.end);
    if (s < e) out.push({ start: s, end: e });
    if (A[i]!.end < B[j]!.end) i++; else j++;
  }
  return out;
}

export function subtract(a: Interval[], b: Interval[]): Interval[] {
  let result = normalize(a);
  for (const cut of normalize(b)) {
    const next: Interval[] = [];
    for (const r of result) {
      if (cut.end <= r.start || cut.start >= r.end) { next.push(r); continue; }
      if (cut.start > r.start) next.push({ start: r.start, end: cut.start });
      if (cut.end < r.end) next.push({ start: cut.end, end: r.end });
    }
    result = next;
  }
  return result;
}

/** Expand weekly rules of one kind into UTC intervals for a local date. Overnight rules are not supported (start<end). */
export function expandRules(date: string, tz: string, rules: WeeklyRule[], kind: "open" | "break"): Interval[] {
  const wd = weekdayOf(date);
  return rules
    .filter((r) => r.weekday === wd && r.kind === kind)
    .map((r) => ({ start: zonedToUtc(date, r.startTime, tz).getTime(), end: zonedToUtc(date, r.endTime, tz).getTime() }));
}

/** Window of the whole local day in UTC (DST days are 23h/25h). */
export function dayWindow(date: string, tz: string): Interval {
  return { start: zonedToUtc(date, "00:00", tz).getTime(), end: zonedToUtc(addDaysISO(date, 1), "00:00", tz).getTime() };
}

export function availableIntervals(q: SlotQuery): Interval[] {
  const day = dayWindow(q.date, q.timezone);
  const branchOpen = expandRules(q.date, q.timezone, q.branchHours, "open");
  const doctorOpen = expandRules(q.date, q.timezone, q.doctorHours, "open");
  // A doctor without a personal schedule works the branch hours.
  let open = q.doctorHours.some((r) => r.kind === "open") ? intersect(branchOpen, doctorOpen) : branchOpen;

  const inDay = (e: ExceptionRule): Interval => ({ start: Math.max(e.startsAt.getTime(), day.start), end: Math.min(e.endsAt.getTime(), day.end) });
  const extraOpen = q.exceptions.filter((e) => e.kind === "open").map(inDay);
  open = normalize([...open, ...extraOpen]);

  const breaks = [
    ...expandRules(q.date, q.timezone, q.branchHours, "break"),
    ...expandRules(q.date, q.timezone, q.doctorHours, "break"),
  ];
  const closed = q.exceptions.filter((e) => e.kind === "closed").map(inDay);
  return subtract(open, [...breaks, ...closed, ...q.busy]);
}

/** Returns slot start instants (UTC) for the date. */
export function computeSlots(q: SlotQuery): Date[] {
  const free = availableIntervals(q);
  const need = (q.durationMinutes + q.bufferMinutes) * MIN;
  const step = q.stepMinutes * MIN;
  const earliest = q.now.getTime() + q.leadMinutes * MIN;
  const day = dayWindow(q.date, q.timezone);
  const out: Date[] = [];
  for (const iv of free) {
    // Align slot starts to the step grid measured from local midnight (predictable 09:00, 09:15...).
    const offset = (iv.start - day.start) % step;
    let t = offset === 0 ? iv.start : iv.start + (step - offset);
    for (; t + need <= iv.end; t += step) {
      if (t >= earliest) out.push(new Date(t));
    }
  }
  return out;
}

export function isSlotAvailable(q: SlotQuery, start: Date): boolean {
  return computeSlots(q).some((s) => s.getTime() === start.getTime());
}
