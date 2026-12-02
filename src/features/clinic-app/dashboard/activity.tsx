import { BellRing, CalendarClock, CalendarPlus, CalendarX2, ChevronRight, ClipboardList, Clock, Globe, Link2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { alertText } from "../alert-text";
import type { activity, Alert } from "../compute";
import type { DayFormat } from "../time";

const icons: Record<keyof ReturnType<typeof activity>["counts"], LucideIcon> = { booked: CalendarPlus, moved: CalendarClock, cancelled: CalendarX2, service: ClipboardList, publish: Globe };

export function ActivityPanel({ data, today, f, className }: { data: ReturnType<typeof activity>; today: string; f: DayFormat; className?: string }) {
  const t = useTranslations("app.act");
  return (
    <Card id="activity" aria-labelledby="activity-title" className={cn("h-full scroll-mt-4", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="activity-title" className="text-lg font-semibold">{t("title")}</h2>
        <p className="text-sm text-muted">{t("period", { from: f.short(data.from), to: f.short(today) })}</p>
      </div>
      {data.latest.length === 0 ? <Empty>{t("empty")}</Empty> : (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-line/60 pb-5 sm:grid-cols-5">
            {(Object.keys(icons) as (keyof typeof icons)[]).map((k) => (
              <div key={k} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted">{t(k)}</dt><dd className="text-2xl font-semibold tabular-nums">{f.n(data.counts[k])}</dd></div>
            ))}
          </dl>
          <ol className="mt-2">
            {data.latest.map((e) => {
              const Icon = icons[e.kind];
              return (
                <li key={e.id} className="flex items-center gap-4 py-2">
                  <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full", e.kind === "cancelled" ? "bg-bad text-bad-ink" : e.kind === "booked" ? "bg-good text-good-ink" : "bg-sky")}><Icon className="size-5" strokeWidth={1.75} /></span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block font-medium">{t(e.kind)}</span>
                    <span className="block text-sm text-muted">{t(`${e.kind}Text`, { service: `⁨${e.service}⁩`, doctor: `⁨${e.doctor}⁩` })}</span>
                  </span>
                  <time dateTime={e.at} className="shrink-0 text-end text-sm text-muted tabular-nums">{e.at.slice(11)}{!e.at.startsWith(today) && <span className="block">{f.short(e.at)}</span>}</time>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Card>
  );
}

const alertIcons: Record<Alert["kind"], LucideIcon> = { hours: Clock, service: ClipboardList, reminder: BellRing, site: Globe, domain: Link2 };

export function AlertsPanel({ list, className }: { list: Alert[]; className?: string }) {
  const t = useTranslations("app");
  return (
    <Card id="alerts" aria-labelledby="alerts-title" className={cn("h-full scroll-mt-4", className)}>
      <h2 id="alerts-title" className="mb-4 text-lg font-semibold">{t("alerts.title")}</h2>
      {list.length === 0 ? <Empty>{t("alerts.empty")}</Empty> : (
        <ul className="grid gap-2">
          {list.map((a) => {
            const Icon = alertIcons[a.kind];
            const { title, detail } = alertText(t, a);
            const bad = a.kind === "reminder" || (a.kind === "domain" && a.failed);
            return (
              <li key={a.id}>
                <Link href={a.href} className={cn("group flex items-center gap-3.5 rounded-2xl px-4 py-3 transition-opacity hover:opacity-85 active:opacity-70", bad ? "bg-bad text-bad-ink" : "bg-warn text-warn-ink")}>
                  <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
                  <span className="min-w-0 flex-1 leading-snug"><span className="block font-medium">{title}</span><span className="block text-sm">{detail}</span></span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 rtl:-scale-x-100" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
