import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button } from "@/components/ui/button";
import { Card } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { localDate } from "@/lib/time";
import { statusAction } from "@/app/app/[clinic]/actions";
import type { getUpcoming } from "@/modules/dashboard/service";
import type { Formats, T } from "./format";
import { StatusBadge, type ApptStatus } from "./status";

export type UpcomingData = Awaited<ReturnType<typeof getUpcoming>>;

type Props = {
  t: T; f: Formats; base: string; slug: string; tz: string; today: string; data: UpcomingData;
  canConfirm: boolean; msgs: FormMessages; className?: string;
};

/** Blueprint 3.1 §3: time, patient (first name + initial), service, doctor, status. A table from 36rem, rows as cards below. */
export function UpcomingPanel({ t, f, base, slug, tz, today, data, canConfirm, msgs, className }: Props) {
  const cols = ["time", "patient", "service", "doctor", "status"] as const;
  const cell = "min-w-0 @min-[36rem]:table-cell @min-[36rem]:py-2.5 @min-[36rem]:pe-3 @min-[36rem]:align-middle";
  return (
    <Card id="upcoming" aria-labelledby="upcoming-title" i={3} className={cn("scroll-mt-4", className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="upcoming-title" className="text-lg font-semibold">{t("dash.upcoming.title")}</h2>
        <Link href={`${base}/appointments`} className="-my-2.5 inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{t("dash.upcoming.all")}</Link>
      </div>
      {data.rows.length === 0 ? <Empty>{t("dash.upcoming.empty")}</Empty> : (
        <div className="@container">
          <table className="block w-full @min-[36rem]:table">
            <thead className="sr-only @min-[36rem]:not-sr-only @min-[36rem]:table-header-group">
              <tr>
                {cols.map((c) => <th key={c} scope="col" className="pe-3 pb-2 text-start text-sm font-normal text-muted">{t(`dash.col.${c}`)}</th>)}
                <th scope="col"><span className="sr-only">{t("dash.open")}</span></th>
              </tr>
            </thead>
            <tbody className="block @min-[36rem]:table-row-group">
              {data.rows.map((r) => {
                const day = localDate(r.startsAt, tz);
                return (
                  <tr key={r.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-y-1 py-3.5 not-first:border-t not-first:border-line/50 @min-[36rem]:table-row @min-[36rem]:not-first:border-0 @min-[36rem]:*:border-t @min-[36rem]:*:border-line/50">
                    <th scope="row" className={cn(cell, "text-start text-lg leading-tight font-semibold tabular-nums")}>
                      <time dateTime={r.startsAt.toISOString()}>{f.time(r.startsAt)}</time>
                      {day !== today && <span className="block text-sm font-normal whitespace-nowrap text-muted">{f.short(day)}</span>}
                    </th>
                    <td className={cn(cell, "font-medium")}><bdi>{r.patient}</bdi></td>
                    <td className={cn(cell, "col-start-2")}><bdi>{r.serviceName}</bdi></td>
                    <td className={cn(cell, "col-start-2 text-muted @min-[36rem]:text-ink")}><bdi>{r.doctorName}</bdi></td>
                    <td className={cn(cell, "col-start-2")}><StatusBadge value={r.status as ApptStatus} t={t} /></td>
                    <td className={cn(cell, "col-start-3 row-span-4 row-start-1 self-center @min-[36rem]:pe-0")}>
                      <div className="-my-1.5 flex flex-col items-end gap-1 @min-[36rem]:flex-row @min-[36rem]:items-center @min-[36rem]:justify-end">
                        {canConfirm && r.status === "pending" && (
                          <ActionForm action={statusAction.bind(null, slug, r.id, "confirmed")} messages={msgs} className="contents">
                            <SubmitButton className={button("quiet", "rounded-full px-4 text-sm")}>{t("dash.confirm")}</SubmitButton>
                          </ActionForm>
                        )}
                        <Link href={`${base}/appointments/${r.id}`} aria-label={`${t("dash.open")}: ${r.patient}`} className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-sky hover:text-ink">
                          <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {data.total > data.rows.length && (
            <p className="border-t border-line/50 pt-3 text-sm text-muted">
              <Link href={`${base}/appointments`} className="text-primary underline-offset-4 hover:underline">{t("dash.upcoming.more", { n: f.n(data.total - data.rows.length) })}</Link>
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
