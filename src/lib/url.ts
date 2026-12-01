import { z } from "zod";

/** أول قيمة نصية من معامل الرابط، وأي شيء آخر يصبح فارغاً. */
export const param = z.preprocess((v) => (Array.isArray(v) ? v[0] : v), z.string().trim().max(100).catch(""));
export const dayParam = param.pipe(z.union([z.iso.date(), z.literal("")]).catch(""));
export const pageParam = param.pipe(z.coerce.number<string>().int().min(1).catch(1));
export const oneOf = <const T extends readonly string[]>(values: T) => param.pipe(z.enum(["", ...values]).catch(""));

type Values = Record<string, string | number>;

/** تغيير أي فلتر يعيد إلى الصفحة الأولى. */
export function buildHref(base: string, values: Values, change: Values = {}, defaults: Values = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...values, page: 1, ...change })) if (v && v !== defaults[k] && !(k === "page" && v === 1)) params.set(k, String(v));
  return params.size ? `${base}?${params}` : base;
}

export function paginate<T>(rows: T[], wanted: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(wanted, pages);
  return { rows: rows.slice((page - 1) * size, page * size), total: rows.length, page, pages };
}

export const localDay = (timeZone: string) => {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  return (iso: string) => f.format(new Date(iso));
};
