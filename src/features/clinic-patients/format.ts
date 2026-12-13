import { localDate, localTime } from "@/lib/time";

/** Dates of the patient pages in the clinic's timezone and the member's language (Latin digits in Arabic, as elsewhere). */
export function ptFormat(locale: string, tz: string) {
  const tag = locale === "ar" ? "ar-u-nu-latn" : locale;
  const make = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag, { timeZone: tz, ...o });
  const date = make({ day: "numeric", month: "short", year: "numeric" });
  const short = make({ day: "numeric", month: "short" });
  const birth = new Intl.DateTimeFormat(tag, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
  const number = new Intl.NumberFormat(tag);
  const pct = new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 0 });
  const year = (d: Date) => localDate(d, tz).slice(0, 4);
  return {
    /** "13 Dec" this year, "13 Dec 2025" otherwise */
    day: (d: Date, now = new Date()) => (year(d) === year(now) ? short : date).format(d),
    date: (d: Date) => date.format(d),
    time: (d: Date) => localTime(d, tz),
    birth: (iso: string) => birth.format(new Date(`${iso}T12:00:00Z`)),
    n: (v: number) => number.format(v),
    pct: (v: number) => pct.format(v),
    list: (items: string[]) => new Intl.ListFormat(tag, { type: "conjunction" }).format(items),
  };
}
export type PtFormat = ReturnType<typeof ptFormat>;
