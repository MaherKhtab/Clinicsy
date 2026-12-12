import { BellRing, CalendarClock, CalendarPlus, CalendarX2, ChevronRight, ClipboardList, Clock, Globe, Link2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { localDate } from "@/lib/time";
import type { AlertKind } from "@/modules/dashboard/compute";
import type { ActivityEvent, ActivityKind } from "@/modules/dashboard/service";
import type { Formats, T } from "./format";

const icons: Record<ActivityKind, LucideIcon> = {
  "booking.created": CalendarPlus, "booking.rescheduled": CalendarClock, "booking.cancelled": CalendarX2,
  "service.created": ClipboardList, "website.published": Globe,
};

/** Blueprint 3.1 §5: bookings, moves, cancellations, new services, site publications — newest first. */
export function ActivityPanel({ t, f, base, tz, today, events, className }: { t: T; f: Formats; base: string; tz: string; today: string; events: ActivityEvent[]; className?: string }) {
  const actor = (e: ActivityEvent) => e.actor.name ?? (e.actor.kind === "patient" ? t("dash.actor.patient") : t("dash.actor.system"));
  return (
    <Card id="activity" aria-labelledby="activity-title" className={cn("h-full scroll-mt-4", className)}>
      <h2 id="activity-title" className="mb-4 text-lg font-semibold">{t("dash.activity.title")}</h2>
      {events.length === 0 ? <Empty>{t("dash.activity.empty")}</Empty> : (
        <ol>
          {events.map((e, i) => {
            const Icon = icons[e.kind];
            const day = localDate(e.at, tz);
            const body = (
              <>
                <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full", e.kind === "booking.cancelled" ? "bg-bad text-bad-ink" : e.kind === "booking.created" ? "bg-good text-good-ink" : "bg-sky")}>
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block font-medium">{t(`dash.activity.${e.kind}`)}</span>
                  <span className="block truncate text-sm text-muted">
                    {e.label && <><bdi>{e.label}</bdi> · </>}<bdi>{actor(e)}</bdi>
                  </span>
                </span>
                <time dateTime={e.at.toISOString()} className="shrink-0 text-end text-sm text-muted tabular-nums">
                  {f.time(e.at)}{day !== today && <span className="block">{f.short(day)}</span>}
                </time>
              </>
            );
            return (
              <li key={`${e.kind}${e.at.getTime()}${i}`}>
                {e.appointmentId
                  ? <Link href={`${base}/appointments/${e.appointmentId}`} className="-mx-2 flex items-center gap-4 rounded-xl px-2 py-2 transition-colors hover:bg-ground">{body}</Link>
                  : <div className="flex items-center gap-4 py-2">{body}</div>}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

const alertIcons: Record<AlertKind, LucideIcon> = {
  doctor_no_hours: Clock, service_no_doctor: ClipboardList, reminder_failed: BellRing, website_incomplete: Globe, domain_unverified: Link2,
};
const alertPath: Record<AlertKind, string> = {
  doctor_no_hours: "/doctors", service_no_doctor: "/services", reminder_failed: "/settings", website_incomplete: "/website", domain_unverified: "/domains",
};

/** Blueprint 3.1 §6: what blocks bookings or the site, each with a link to fix it. */
export function AlertsPanel({ t, base, list, className }: { t: T; base: string; list: { kind: AlertKind; count: number }[]; className?: string }) {
  return (
    <Card id="alerts" aria-labelledby="alerts-title" className={cn("h-full scroll-mt-4", className)}>
      <h2 id="alerts-title" className="mb-4 text-lg font-semibold">{t("dash.alerts.title")}</h2>
      {list.length === 0 ? <Empty>{t("dash.alerts.none")}</Empty> : (
        <ul className="grid gap-2">
          {list.map((a) => {
            const Icon = alertIcons[a.kind];
            const bad = a.kind === "reminder_failed";
            return (
              <li key={a.kind}>
                <Link href={`${base}${alertPath[a.kind]}`} className={cn("flex items-center gap-3.5 rounded-2xl px-4 py-3 transition-opacity hover:opacity-85 active:opacity-70", bad ? "bg-bad text-bad-ink" : "bg-warn text-warn-ink")}>
                  <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
                  <span className="min-w-0 flex-1 leading-snug font-medium">{t(`dash.alert.${a.kind}`, { n: a.count })}</span>
                  <span className="text-sm underline-offset-4">{t("dash.alert.fix")}</span>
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
