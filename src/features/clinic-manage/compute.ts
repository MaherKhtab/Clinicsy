import { addDaysISO, localDate, localTime, weekdayOf } from "@/lib/time";

/** Pure helpers of the team, branches, services and finance pages. No database access. */

type Search = Record<string, string | string[] | undefined>;
const DAY = 86_400_000;

export function pickView<const T extends readonly string[]>(sp: Search, list: T, fallback: T[number], key = "view"): T[number] {
  const v = sp[key];
  return typeof v === "string" && (list as readonly string[]).includes(v) ? v : fallback;
}

type Appt = { startsAt: Date; status: string; doctorId: string; serviceId: string; branchId: string; serviceName: string; doctorName: string; branchName: string };
const live = (s: string) => s === "pending" || s === "confirmed";

/** A doctor's figures: today (not cancelled), live ones in the next 7 days after today, and the last 30 days' outcomes. */
export function doctorFigures(list: Pick<Appt, "startsAt" | "status" | "doctorId">[], doctorId: string, now: Date, tz: string) {
  const mine = list.filter((a) => a.doctorId === doctorId);
  const today = localDate(now, tz);
  const weekEnd = addDaysISO(today, 7);
  const since = now.getTime() - 30 * DAY;
  const day = (a: { startsAt: Date }) => localDate(a.startsAt, tz);
  const upcoming = mine.filter((a) => live(a.status) && a.startsAt.getTime() > now.getTime()).sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return {
    today: mine.filter((a) => day(a) === today && a.status !== "cancelled").length,
    week: upcoming.filter((a) => day(a) > today && day(a) <= weekEnd).length,
    done30: mine.filter((a) => a.status === "completed" && a.startsAt.getTime() >= since).length,
    noShow30: mine.filter((a) => a.status === "no_show" && a.startsAt.getTime() >= since).length,
    next: upcoming[0]?.startsAt ?? null,
  };
}

export type HourRow = { doctorId: string | null; branchId: string; weekday: number; start: string; end: string; kind: "open" | "break" };

/** A branch's opening span on a weekday (earliest start, latest end), or null when closed. */
export function branchShift(rows: HourRow[], branchId: string, weekday: number): [string, string] | null {
  const open = rows.filter((r) => r.doctorId === null && r.branchId === branchId && r.weekday === weekday && r.kind === "open");
  if (!open.length) return null;
  return [open.map((r) => r.start).sort()[0]!.slice(0, 5), open.map((r) => r.end).sort().at(-1)!.slice(0, 5)];
}

/** Open at a clinic time ("HH:MM"): inside an open span and outside the breaks. */
export function isOpenAt(rows: HourRow[], branchId: string, weekday: number, time: string): boolean {
  const mine = rows.filter((r) => r.doctorId === null && r.branchId === branchId && r.weekday === weekday);
  const inside = (r: HourRow) => r.start.slice(0, 5) <= time && time < r.end.slice(0, 5);
  return mine.some((r) => r.kind === "open" && inside(r)) && !mine.some((r) => r.kind === "break" && inside(r));
}

/** Open now (in the branch's own time zone) and today's opening span there. */
export function branchNow(rows: HourRow[], branchId: string, now: Date, tz: string): { open: boolean; shift: [string, string] | null } {
  const wd = weekdayOf(localDate(now, tz));
  return { open: isOpenAt(rows, branchId, wd, localTime(now, tz)), shift: branchShift(rows, branchId, wd) };
}

/** A doctor's span at a branch on a weekday: their own hours, or the branch's when they have none anywhere. */
export function doctorShift(rows: HourRow[], doctorId: string, branchId: string, weekday: number): [string, string] | null {
  if (!rows.some((r) => r.doctorId === doctorId)) return branchShift(rows, branchId, weekday);
  const own = rows.filter((r) => r.doctorId === doctorId && r.branchId === branchId && r.weekday === weekday && r.kind === "open");
  if (!own.length) return null;
  return [own.map((r) => r.start).sort()[0]!.slice(0, 5), own.map((r) => r.end).sort().at(-1)!.slice(0, 5)];
}

/** Where a doctor works: the branches of their own hours, or (no own hours at all) every branch that has hours. */
export function doctorBranchIds(rows: HourRow[], doctorId: string): { unset: boolean; ids: string[] } {
  const own = [...new Set(rows.filter((r) => r.doctorId === doctorId && r.kind === "open").map((r) => r.branchId))];
  if (own.length) return { unset: false, ids: own };
  return { unset: true, ids: [...new Set(rows.filter((r) => r.doctorId === null && r.kind === "open").map((r) => r.branchId))] };
}

export type InviteState = "pending" | "accepted" | "revoked" | "expired";
export function inviteState(i: { expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null }, now: Date): InviteState {
  if (i.acceptedAt) return "accepted";
  if (i.revokedAt) return "revoked";
  return i.expiresAt.getTime() <= now.getTime() ? "expired" : "pending";
}

export const PERM_GROUPS = ["appointments", "patients", "clinic", "website", "admin"] as const;
export type PermGroup = (typeof PERM_GROUPS)[number];
export function permGroup(perm: string): PermGroup {
  const area = perm.split(".")[0]!;
  if (area === "appointments" || area === "patients" || area === "website") return area;
  if (area === "doctors" || area === "services" || area === "branches") return "clinic";
  return "admin";
}

export const FIN_PERIODS = ["month", "last", "q", "year"] as const;
export type FinPeriod = (typeof FIN_PERIODS)[number];
/** [first day, day after the last day] as clinic dates. */
export function finPeriod(p: FinPeriod, today: string): [string, string] {
  const [y, m] = today.split("-").map(Number) as [number, number];
  const first = (yy: number, mm: number) => `${yy + Math.floor((mm - 1) / 12)}-${String(((mm - 1) % 12 + 12) % 12 + 1).padStart(2, "0")}-01`;
  if (p === "month") return [first(y, m), first(y, m + 1)];
  if (p === "last") return [m === 1 ? `${y - 1}-12-01` : first(y, m - 1), first(y, m)];
  if (p === "year") return [`${y}-01-01`, `${y + 1}-01-01`];
  return [addDaysISO(today, -89), addDaysISO(today, 1)];
}

type Part = { key: string; name: string; cents: number; n: number };
const ranked = (m: Map<string, Part>) => [...m.values()].sort((a, b) => b.cents - a.cents || b.n - a.n);

/**
 * Estimated revenue: current price × completed appointments ("earned"), live future ones ("expected"), and what
 * no-shows and cancellations would have brought. Completed ones of services without a price are only counted.
 */
export function revenueOf(list: Appt[], prices: Map<string, number | null>, now: Date, tz: string) {
  let earned = 0, completed = 0, unpriced = 0, expected = 0, expectedN = 0, noShow = 0, noShowN = 0, cancel = 0, cancelN = 0;
  const byService = new Map<string, Part>(), byDoctor = new Map<string, Part>(), byBranch = new Map<string, Part>();
  const daily = new Map<string, number>();
  const add = (m: Map<string, Part>, key: string, name: string, cents: number) => {
    const p = m.get(key) ?? { key, name, cents: 0, n: 0 };
    p.cents += cents; p.n += 1; m.set(key, p);
  };
  for (const a of list) {
    const price = prices.get(a.serviceId) ?? null;
    if (a.status === "completed") {
      completed++;
      if (price === null) { unpriced++; continue; }
      earned += price;
      add(byService, a.serviceId, a.serviceName, price);
      add(byDoctor, a.doctorId, a.doctorName, price);
      add(byBranch, a.branchId, a.branchName, price);
      const d = localDate(a.startsAt, tz);
      daily.set(d, (daily.get(d) ?? 0) + price);
    } else if (price !== null && live(a.status) && a.startsAt.getTime() > now.getTime()) {
      expected += price; expectedN++;
    } else if (price !== null && a.status === "no_show") {
      noShow += price; noShowN++;
    } else if (price !== null && a.status === "cancelled") {
      cancel += price; cancelN++;
    }
  }
  return { earned, completed, unpriced, expected, expectedN, noShow, noShowN, cancel, cancelN, byService: ranked(byService), byDoctor: ranked(byDoctor), byBranch: ranked(byBranch), daily };
}

/** Money in the clinic currency, whole units when there are no cents. */
export function moneyFormat(locale: string, currency: string) {
  const tag = locale === "ar" ? "ar-u-nu-latn" : locale;
  const whole = new Intl.NumberFormat(tag, { style: "currency", currency, maximumFractionDigits: 0 });
  const exact = new Intl.NumberFormat(tag, { style: "currency", currency });
  return (cents: number) => (cents % 100 === 0 ? whole : exact).format(cents / 100);
}
