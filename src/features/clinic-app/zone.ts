import { addDays, clock } from "./time";

/** تحويل وقت العيادة المحلي إلى UTC مع التوقيت الصيفي والشتوي. لا إزاحة ثابتة في أي مكان. */
const formats = new Map<string, Intl.DateTimeFormat>();
function offsetAt(utc: number, tz: string) {
  let f = formats.get(tz);
  if (!f) formats.set(tz, (f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })));
  const p = { year: NaN, month: NaN, day: NaN, hour: NaN, minute: NaN };
  for (const x of f.formatToParts(utc)) if (x.type in p) p[x.type as keyof typeof p] = Number(x.value);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(utc / 60_000) * 60_000) / 60_000);
}

export type Zoned = { kind: "ok" | "ambiguous"; utc: string; offset: number } | { kind: "gap" };

/** gap: وقت لا وجود له (تقديم الساعة). ambiguous: وقت يتكرر (تأخيرها)، ونأخذ الأول. */
export function toZoned(day: string, minutes: number, tz: string): Zoned {
  const wall = Date.parse(`${day}T${clock(minutes)}:00Z`);
  const offsets = [...new Set([offsetAt(wall - 86_400_000, tz), offsetAt(wall + 86_400_000, tz)])];
  const hits = offsets.filter((o) => offsetAt(wall - o * 60_000, tz) === o).sort((a, b) => b - a);
  const [first] = hits;
  if (first === undefined) return { kind: "gap" };
  return { kind: hits.length > 1 ? "ambiguous" : "ok", utc: new Date(wall - first * 60_000).toISOString(), offset: first };
}

/** +60: تُقدَّم الساعة في هذا اليوم. -60: تُؤخَّر. 0: لا تغيير. */
export const clockChange = (day: string, tz: string) =>
  offsetAt(Date.parse(`${day}T12:00:00Z`), tz) - offsetAt(Date.parse(`${addDays(day, -1)}T12:00:00Z`), tz);

export const offsetLabel = (minutes: number) => `UTC${minutes < 0 ? "-" : "+"}${Math.floor(Math.abs(minutes) / 60)}${minutes % 60 ? `:${String(Math.abs(minutes) % 60).padStart(2, "0")}` : ""}`;
