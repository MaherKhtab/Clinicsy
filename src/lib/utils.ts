import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/**
 * قيمة يضمن الكود وجودها (فهرس في بيانات ثابتة أو بعد فحص الطول). مع noUncheckedIndexedAccess
 * يرمي خطأ واضحاً بدل أن يمر undefined بصمت، كما في إعداد TypeScript للباك اند.
 */
export function must<T>(value: T | undefined, what = "value"): T {
  if (value === undefined) throw new Error(`Missing ${what}`);
  return value;
}
