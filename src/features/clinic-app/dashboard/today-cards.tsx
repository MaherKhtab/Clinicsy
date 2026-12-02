import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { CountUp } from "@/components/ui/fernly";
import { cn } from "@/lib/utils";
import type { todayCards } from "../compute";
import { dashboardHref, type DashboardQuery } from "../query";

export function TodayCards({ cards: c, query, time }: { cards: ReturnType<typeof todayCards>; query: DashboardQuery; time: string }) {
  const t = useTranslations("app.cards");
  const day = (status: DashboardQuery["status"]) => dashboardHref(query, { view: "day", date: "", doctor: "", branch: "", status }, "#calendar");
  const items = [
    { key: "total", value: c.total, hint: t("totalHint", { n: c.completed }), href: day("") },
    { key: "confirmed", value: c.confirmed, hint: t("confirmedHint"), href: day("confirmed") },
    { key: "pending", value: c.pending, hint: t("pendingHint", { n: c.pendingLater }), href: day("pending") },
    { key: "upcoming", value: c.upcoming, hint: t("upcomingHint", { time }), href: dashboardHref(query, { range: "today" }, "#upcoming") },
    { key: "website", value: c.website, hint: t("websiteHint"), href: dashboardHref(query, { range: "today" }, "#activity") },
    { key: "cancelled", value: c.cancelled, hint: t("cancelledHint"), href: day("cancelled") },
  ] as const;
  return (
    <ul id="today" aria-label={t("label")} className="scroll-mt-4 mt-6 grid grid-cols-2 gap-3 @min-[40rem]:gap-4 @min-[52rem]:grid-cols-3">
      {items.map(({ key, value, hint, href }, i) => (
        <li key={key} className="fy-enter" style={{ "--i": i } as CSSProperties}>
          <Link
            href={href}
            aria-label={`${t("open", { name: t(key) })}: ${value}. ${hint}`}
            className={cn(
              "group flex h-full min-h-36 flex-col rounded-[20px] p-4 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[translate] duration-300 ease-calm hover:-translate-y-0.5 active:translate-y-0 sm:p-5",
              i === 0 ? "fy-hero" : "bg-paper",
            )}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="leading-snug">{t(key)}</span>
              <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-[rotate,background-color,color] duration-300 ease-calm group-hover:rotate-45", i === 0 ? "bg-[#F1FAEE] text-[#1D3557]" : "ring-1 ring-field ring-inset group-hover:bg-ink group-hover:text-paper")}>
                <ArrowUpRight className="size-4.5 rtl:-scale-x-100" />
              </span>
            </span>
            <span className="mt-auto pt-2 text-4xl leading-tight font-semibold tabular-nums sm:text-5xl"><CountUp value={value} /></span>
            <span className={cn("mt-1 text-sm", i !== 0 && "text-muted")}>{hint}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
