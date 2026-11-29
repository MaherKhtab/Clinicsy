import { fromZonedTime, formatInTimeZone } from "date-fns-tz";

/** Convert a local wall-clock date+time in `tz` to a UTC instant. Handles DST transitions. */
export function zonedToUtc(dateISO: string, time: string, tz: string): Date {
  const t = time.length === 5 ? `${time}:00` : time.slice(0, 8);
  return fromZonedTime(`${dateISO}T${t}`, tz);
}

/** Local calendar date (YYYY-MM-DD) of an instant in `tz`. */
export function localDate(instant: Date, tz: string): string {
  return formatInTimeZone(instant, tz, "yyyy-MM-dd");
}

export function localTime(instant: Date, tz: string): string {
  return formatInTimeZone(instant, tz, "HH:mm");
}

/** Weekday 0..6 (Sunday=0) of a local calendar date. */
export function weekdayOf(dateISO: string): number {
  const [y, m, d] = dateISO.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function formatLocal(instant: Date, tz: string, locale: string, opts?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale, { timeZone: tz, dateStyle: "medium", timeStyle: "short", ...opts }).format(instant);
}

export function formatMoney(cents: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

export { formatInTimeZone };
