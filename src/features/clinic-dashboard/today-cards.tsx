import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { CountUp } from "@/components/ui/fernly";
import { cn } from "@/lib/utils";
import { dashHref, type DashQuery, type T } from "./format";

export type TodayCardsData = { total: number; confirmed: number; pending: number; cancelled: number; upcoming: number; fromWebsite: number };

/** Blueprint 3.1 §2: six numbers for today, each opening the matching view. */
export function TodayCards({ t, base, q, today, cards: c }: { t: T; base: string; q: DashQuery; today: string; cards: TodayCardsData }) {
  const day = (status: string) => dashHref(base, q, { view: "day", date: today, status }, "#calendar");
  const items = [
    { key: "total", value: c.total, href: day("") },
    { key: "confirmed", value: c.confirmed, href: day("confirmed") },
    { key: "pending", value: c.pending, href: day("pending") },
    { key: "upcoming", value: c.upcoming, href: dashHref(base, q, { range: "today" }, "#upcoming") },
    { key: "fromWebsite", value: c.fromWebsite, href: dashHref(base, q, {}, "#activity") },
    { key: "cancelled", value: c.cancelled, href: day("cancelled") },
  ] as const;
  return (
    <section aria-labelledby="cards-title" className="mt-6">
      <h2 id="cards-title" className="sr-only">{t("dash.cards.title")}</h2>
      <ul className="grid grid-cols-2 gap-3 @min-[40rem]:gap-4 @min-[52rem]:grid-cols-3">
        {items.map(({ key, value, href }, i) => (
          <li key={key} className="fy-enter" style={{ "--i": i } as CSSProperties}>
            <Link
              href={href}
              aria-label={`${t(`dash.card.${key}`)}: ${value}`}
              className={cn(
                "group flex h-full min-h-32 flex-col rounded-[20px] p-4 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[translate] duration-300 ease-calm hover:-translate-y-0.5 active:translate-y-0 sm:p-5",
                i === 0 ? "fy-hero" : "bg-paper",
              )}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="leading-snug">{t(`dash.card.${key}`)}</span>
                <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-[rotate,background-color,color] duration-300 ease-calm group-hover:rotate-45", i === 0 ? "bg-[#F1FAEE] text-[#1D3557]" : "ring-1 ring-field ring-inset group-hover:bg-ink group-hover:text-paper")}>
                  <ArrowUpRight className="size-4.5 rtl:-scale-x-100" />
                </span>
              </span>
              <span className="mt-auto pt-2 text-4xl leading-tight font-semibold tabular-nums sm:text-5xl"><CountUp value={value} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
