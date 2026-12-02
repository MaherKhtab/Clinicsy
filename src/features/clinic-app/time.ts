/** كل الأوقات بتوقيت العيادة المحلي: اليوم "YYYY-MM-DD" والوقت دقائق من منتصف الليل. */
const ms = (day: string) => Date.parse(`${day}T12:00:00Z`);
export const addDays = (day: string, n: number) => new Date(ms(day) + n * 86_400_000).toISOString().slice(0, 10);
/** 0 = الإثنين */
export const weekday = (day: string) => (new Date(ms(day)).getUTCDay() + 6) % 7;
export const weekOf = (day: string) => Array.from({ length: 7 }, (_, i) => addDays(day, i - weekday(day)));
/** أسابيع كاملة تغطي الشهر، من الإثنين إلى الأحد. */
export function monthGrid(day: string) {
  const days = weekOf(`${day.slice(0, 7)}-01`);
  for (let next = addDays(days.at(-1) ?? day, 1); next.slice(0, 7) === day.slice(0, 7); next = addDays(next, 7)) days.push(...weekOf(next));
  return days;
}
/** يُبقي رقم اليوم ضمن طول الشهر الجديد. */
export function addMonths(day: string, n: number) {
  // يوم غير صالح يعطي NaN كما كان، دون undefined في الحساب.
  const [y = NaN, m = NaN, d = NaN] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function dayFormat(locale: string) {
  const tag = locale === "ar" ? "ar-u-nu-latn" : locale;
  const make = (o: Intl.DateTimeFormatOptions) => {
    const f = new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...o });
    return (day: string) => f.format(ms(day.slice(0, 10)));
  };
  const number = new Intl.NumberFormat(tag);
  return {
    full: make({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    long: make({ weekday: "long", day: "numeric", month: "long" }),
    short: make({ day: "numeric", month: "short" }),
    month: make({ month: "long", year: "numeric" }),
    dow: make({ weekday: "long" }),
    dowShort: make({ weekday: "short" }),
    n: (v: number) => number.format(v),
  };
}
export type DayFormat = ReturnType<typeof dayFormat>;
