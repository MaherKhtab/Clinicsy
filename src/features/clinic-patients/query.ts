import { buildHref } from "@/lib/url";
import { addDaysISO } from "@/lib/time";

/** Pure helpers of the patients pages (workspace look, real backend data). No database access. */

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] ?? "" : v ?? "");
const pick = <const T extends readonly string[]>(list: T, v: string, fallback: T[number]): T[number] => ((list as readonly string[]).includes(v) ? v : fallback);
const page = (v: string) => (/^\d+$/.test(v) && Number(v) >= 1 ? Number(v) : 1);

export const PT_PAGE_SIZE = 15;
export const PT_VIEWS = ["all", "upcoming", "recent", "incomplete"] as const;
export type PtView = (typeof PT_VIEWS)[number];
export const PT_SORTS = ["recent", "name", "last"] as const;
export type PtSort = (typeof PT_SORTS)[number];
export type PtQuery = { view: PtView; sort: PtSort; page: number };

export type PtRow = {
  id: string; fullName: string; email: string | null; phone: string | null; dateOfBirth: string | null; createdAt: Date;
  visits: number; noShows: number; cancelled: number; lastVisitAt: Date | null; nextAt: Date | null;
};

export function parsePtQuery(sp: Search): PtQuery {
  return { view: pick(PT_VIEWS, one(sp.view), "all"), sort: pick(PT_SORTS, one(sp.sort), "recent"), page: page(one(sp.page)) };
}
export const ptHref = (base: string, q: PtQuery, change: Partial<PtQuery> = {}) => buildHref(base, q, change, { view: "all", sort: "recent" });

export const MISSING = ["phone", "email", "dateOfBirth"] as const;
export type Missing = (typeof MISSING)[number];
/** Contact fields a patient file still lacks (the "incomplete" view and the file's hint). */
export const missingOf = (p: Pick<PtRow, Missing>): Missing[] => MISSING.filter((k) => !p[k]);

/** Field names (messages/pt `f.*`) for "missing: …" lines. */
export const FIELD = { phone: "f.phone", email: "f.email", dateOfBirth: "f.dob" } as const satisfies Record<Missing, string>;

const RECENT_DAYS = 30;
export function inView(p: PtRow, view: PtView, now: Date): boolean {
  if (view === "upcoming") return p.nextAt !== null && p.nextAt.getTime() > now.getTime();
  if (view === "recent") return now.getTime() - p.createdAt.getTime() <= RECENT_DAYS * 86_400_000;
  if (view === "incomplete") return missingOf(p).length > 0;
  return true;
}
export const countViews = (rows: PtRow[], now: Date) =>
  Object.fromEntries(PT_VIEWS.map((v) => [v, rows.filter((r) => inView(r, v, now)).length])) as Record<PtView, number>;

export function sortRows<R extends PtRow>(rows: R[], sort: PtSort, locale: string): R[] {
  const list = [...rows];
  if (sort === "name") return list.sort((a, b) => a.fullName.localeCompare(b.fullName, locale));
  if (sort === "last") return list.sort((a, b) => (b.lastVisitAt?.getTime() ?? -Infinity) - (a.lastVisitAt?.getTime() ?? -Infinity));
  return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/** Whole years between a YYYY-MM-DD birth date and `today` (YYYY-MM-DD, clinic time). */
export function ageOn(dob: string | null, today: string): number | null {
  if (!dob) return null;
  const [y, m, d] = dob.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => [...p][0]!.toUpperCase()).join("");
}

// ----- visits log -------------------------------------------------------------
export const VISIT_PERIODS = ["7", "30", "90"] as const;
export const VISIT_STATUSES = ["completed", "no_show", "cancelled"] as const;
export type VisitQuery = { period: (typeof VISIT_PERIODS)[number]; doctor: string; status: "" | (typeof VISIT_STATUSES)[number]; page: number };

export function parseVisitQuery(sp: Search): VisitQuery {
  const status = one(sp.status);
  return {
    period: pick(VISIT_PERIODS, one(sp.period), "30"),
    doctor: one(sp.doctor).slice(0, 64),
    status: (VISIT_STATUSES as readonly string[]).includes(status) ? (status as VisitQuery["status"]) : "",
    page: page(one(sp.page)),
  };
}
export const visitHref = (base: string, q: VisitQuery, change: Partial<VisitQuery> = {}) => buildHref(base, q, change, { period: "30" });
/** The last N days, today included (clinic dates). */
export const visitRange = (period: VisitQuery["period"], today: string): [string, string] => [addDaysISO(today, 1 - Number(period)), today];
