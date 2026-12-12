import { formatInTimeZone } from "@/lib/time";
import type { I18n } from "@/lib/i18n/server";
import type { Range, View } from "@/modules/dashboard/compute";

/** Shared helpers of the clinic dashboard components (server side). */

export type T = I18n["t"];

/** Dates are shown in the clinic's timezone and the user's language. */
export function formats(intl: string, tz: string) {
  const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions, utc = false) => new Intl.DateTimeFormat(intl, { ...o, timeZone: utc ? "UTC" : tz });
  const short = f({ day: "numeric", month: "short" }, true);
  const long = f({ weekday: "long", day: "numeric", month: "long" }, true);
  const dow = f({ weekday: "short" }, true);
  const month = f({ month: "long", year: "numeric" }, true);
  const n = new Intl.NumberFormat(intl);
  return {
    time: (d: Date) => formatInTimeZone(d, tz, "HH:mm"),
    /** a YYYY-MM-DD day */
    short: (iso: string) => short.format(at(iso)),
    long: (iso: string) => long.format(at(iso)),
    dow: (iso: string) => dow.format(at(iso)),
    month: (iso: string) => month.format(at(iso)),
    dayNum: (iso: string) => n.format(Number(iso.slice(8))),
    n: (v: number) => n.format(v),
  };
}
export type Formats = ReturnType<typeof formats>;

export type DashQuery = { range: Range; view: View; date: string; doctor: string; branch: string; status: string };

/** Link to the dashboard with some URL state changed; empty values are left out. */
export function dashHref(base: string, q: DashQuery, patch: Partial<DashQuery> = {}, hash = "", path = "/dashboard") {
  const next = { ...q, ...patch };
  const p = new URLSearchParams();
  if (next.range !== "today") p.set("range", next.range);
  if (next.view !== "week") p.set("view", next.view);
  for (const k of ["date", "doctor", "branch", "status"] as const) if (next[k]) p.set(k, next[k]);
  const s = p.toString();
  return `${base}${path}${s ? `?${s}` : ""}${hash}`;
}
