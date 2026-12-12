import { cn } from "@/lib/utils";
import type { T } from "@/features/clinic-dashboard/format";
import { statusLook } from "@/features/clinic-dashboard/status";
import { STATUSES, type ApptStatus } from "./query";

/** All five statuses; the current one coloured, the ones the member may set next marked. */
export function StatusTrack({ t, value, next }: { t: T; value: ApptStatus; next: ApptStatus[] }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-5" data-testid="ap-status">
      {STATUSES.map((s) => {
        const { icon: Icon, box } = statusLook[s];
        const on = s === value;
        return (
          <li key={s} aria-current={on ? "step" : undefined} className={cn("flex items-center gap-3 rounded-2xl px-3.5 py-2.5 sm:flex-col sm:items-start sm:gap-1.5", on ? box : "bg-ground text-muted")}>
            <Icon aria-hidden className="size-5 shrink-0" strokeWidth={on ? 2 : 1.5} />
            <span className={cn("min-w-0 flex-1 leading-tight", on && "font-semibold")}>{t(`status.${s}`)}</span>
            <span className="text-sm">{on ? t("ap.detail.now") : next.includes(s) ? t("ap.detail.canNext") : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}

export type HistoryEvent = { id: string; type: string; actorKind: string; createdAt: Date; data: Record<string, unknown> };

/** Appointment events newest first: booked, moved, cancelled, status changes. */
export function History({ t, events, stamp }: { t: T; events: HistoryEvent[]; stamp: (d: Date) => string }) {
  const title = (e: HistoryEvent) => {
    if (e.type === "created" || e.type === "rescheduled" || e.type === "cancelled") return t(`ap.log.${e.type}`);
    if (e.type.startsWith("status.")) {
      const to = e.type.slice(7);
      return (STATUSES as readonly string[]).includes(to) ? t("ap.log.status", { to: t(`status.${to as ApptStatus}`) }) : t("ap.log.other");
    }
    return t("ap.log.other");
  };
  const who = (kind: string) => (kind === "patient" ? t("ap.log.patient") : kind === "system" ? t("ap.log.system") : t("ap.source.staff"));
  return (
    <ol className="grid">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
          <span className="font-medium">{title(e)}</span>
          <span className="text-sm text-muted"><bdi>{who(e.actorKind)}</bdi> · <time dateTime={e.createdAt.toISOString()} className="tabular-nums">{stamp(e.createdAt)}</time></span>
        </li>
      ))}
    </ol>
  );
}
