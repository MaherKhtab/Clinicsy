"use client";

import { CalendarDays } from "lucide-react";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";
import { field } from "./button";

type Props = { id?: string; name: string; value: string; empty: string; min?: string; max?: string; className?: string; onChange: (v: string) => void };

/**
 * المتصفح يعرض حقل التاريخ وأيقونته بلغة الجهاز. خارج التحرير نعرض التاريخ بلغة الصفحة،
 * وعند التركيز يظهر الحقل الأصلي كاملاً. زر التقويم الأصلي شفاف فوق أيقونتنا.
 */
export function DateField({ value, empty, className, onChange, ...rest }: Props) {
  const locale = useLocale();
  const text = value && new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value));
  return (
    <span className="relative block min-w-0">
      <input
        {...rest}
        key={value}
        type="date"
        dir="ltr"
        defaultValue={value}
        onChange={(e) => e.target.value !== value && onChange(e.target.value)}
        className={cn(field, "date-native peer", className)}
      />
      <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 start-3 end-10 flex items-center overflow-hidden whitespace-nowrap peer-focus:hidden", text ? "text-ink" : "text-muted")}>{text || empty}</span>
      <CalendarDays aria-hidden className="pointer-events-none absolute end-3 top-3 size-5 text-muted" strokeWidth={1.75} />
    </span>
  );
}
