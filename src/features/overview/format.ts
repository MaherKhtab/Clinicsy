/** الأرقام لاتينية في كل اللغات حتى تتطابق مع الفواتير، والتواريخ بتوقيت مصدر البيانات. */
export function createFormat(locale: string, timeZone: string) {
  const tag = locale === "ar" ? "ar-u-nu-latn" : locale;
  const date = (options: Intl.DateTimeFormatOptions) => {
    const f = new Intl.DateTimeFormat(tag, { timeZone, ...options });
    return (value: Date | string) => f.format(new Date(value));
  };
  const number = new Intl.NumberFormat(tag, { maximumFractionDigits: 1 });
  const money = (cents: number, currency: string) =>
    new Intl.NumberFormat(tag, { style: "currency", currency, trailingZeroDisplay: "stripIfInteger" }).format(cents / 100);
  return {
    number: (n: number) => number.format(n),
    money,
    /** بخانتين دائماً، للفواتير. */
    cents: (cents: number, currency: string) => new Intl.NumberFormat(tag, { style: "currency", currency }).format(cents / 100),
    /** مبلغ لكل عملة. لا مبالغ = صفر بلا عملة مخترعة. */
    sums: (sums: Map<string, number>) => (sums.size ? [...sums].map(([currency, cents]) => money(cents, currency)) : ["0"]),
    day: date({ day: "numeric", month: "short" }),
    month: date({ month: "short" }),
    fullDay: date({ day: "numeric", month: "short", year: "numeric" }),
    /** بلا سنة إن كانت سنة المرجع نفسها، لتقصير الجداول. */
    near: (value: string, ref: string) => {
      const year = date({ year: "numeric" });
      return (year(value) === year(ref) ? date({ day: "numeric", month: "short" }) : date({ day: "numeric", month: "short", year: "numeric" }))(value);
    },
    stamp: date({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  };
}

export type Format = ReturnType<typeof createFormat>;
