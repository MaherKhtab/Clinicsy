import Link from "next/link";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import type { ApptRow } from "../contract";
import { clock, type DayFormat } from "../time";
import { ApptStatusBadge } from "./appt-status";
import { RowActions } from "./row-actions";

type Props = { rows: ApptRow[]; total: number; clinicId: string; today: string; editable: boolean; f: DayFormat; className?: string };

/** جدول من عرض 36rem، وتحته بطاقة مضغوطة لكل موعد. */
export function UpcomingPanel({ rows, total, clinicId, today, editable, f, className }: Props) {
  const t = useTranslations("app.upcoming");
  const columns = (["time", "patient", "service", "doctor", "status"] as const);
  const cell = "min-w-0 @min-[36rem]:table-cell @min-[36rem]:py-2.5 @min-[36rem]:pe-3 @min-[36rem]:align-middle";
  return (
    <Card id="upcoming" aria-labelledby="upcoming-title" i={3} className={cn("scroll-mt-4", className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="upcoming-title" className="text-lg font-semibold">{t("title")}</h2>
        <Link href="/workspace/appointments" className="-my-2.5 inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{t("all")}</Link>
      </div>
      {rows.length === 0 ? <Empty>{t("empty")}</Empty> : (
        <div className="@container">
          <table role="table" aria-labelledby="upcoming-title" className="block w-full @min-[36rem]:table">
            <thead role="rowgroup" className="sr-only @min-[36rem]:not-sr-only @min-[36rem]:table-header-group">
              <tr role="row">
                {columns.map((c) => <th key={c} role="columnheader" scope="col" className="pe-3 pb-2 text-start text-sm font-normal text-muted">{t(c)}</th>)}
                {editable && <th role="columnheader" scope="col"><span className="sr-only">{t("actions")}</span></th>}
              </tr>
            </thead>
            <tbody role="rowgroup" className="block @min-[36rem]:table-row-group">
              {rows.map((r) => (
                <tr key={r.id} role="row" className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-y-1 py-3.5 *:border-line/50 not-first:border-t not-first:border-line/50 @min-[36rem]:table-row @min-[36rem]:not-first:border-0 @min-[36rem]:*:border-t">
                  <th role="rowheader" scope="row" className={cn(cell, "text-start text-lg leading-tight font-semibold tabular-nums")}>
                    <time dateTime={`${r.day}T${clock(r.start)}`}>{clock(r.start)}</time>
                    {r.day !== today && <span className="block text-sm font-normal whitespace-nowrap text-muted">{f.short(r.day)}</span>}
                  </th>
                  <td role="cell" className={cn(cell, "font-medium")}><bdi>{r.patient}</bdi></td>
                  <td role="cell" className={cn(cell, "col-start-2")}><bdi>{r.service}</bdi></td>
                  <td role="cell" className={cn(cell, "col-start-2 text-muted @min-[36rem]:text-ink")}><bdi>{r.doctor}</bdi></td>
                  <td role="cell" className={cn(cell, "col-start-2")}><ApptStatusBadge value={r.status} /></td>
                  {editable && <td role="cell" className={cn(cell, "col-start-3 row-span-4 row-start-1 self-center @min-[36rem]:pe-0")}><RowActions id={r.id} version={r.version} clinicId={clinicId} pending={r.status === "pending"} name={r.patient} ref_={r.ref} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line/50 pt-3 text-sm text-muted">{t("shown", { n: f.n(rows.length), all: f.n(total) })}</p>
        </div>
      )}
    </Card>
  );
}
