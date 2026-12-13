import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { Pager } from "@/components/ui/pager";
import { cn } from "@/lib/utils";
import { paginate } from "@/lib/url";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can, scopedDoctorId } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { ApptStatusBadge } from "@/features/clinic-app/dashboard/appt-status";
import type { ApptStatus } from "@/features/clinic-appointments/query";
import { ptFormat } from "@/features/clinic-patients/format";
import { PtHeader } from "@/features/clinic-patients/header";
import { VISIT_PERIODS, VISIT_STATUSES, parseVisitQuery, visitHref, visitRange } from "@/features/clinic-patients/query";
import { SelectNav } from "@/features/clinic-patients/select-nav";

type Search = Record<string, string | string[] | undefined>;
const PAGE = 20;
const tab = (on: boolean) => cn("flex min-h-11 grow items-center justify-center gap-2 rounded-full px-4 whitespace-nowrap transition-colors sm:grow-0", on ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky/60 hover:text-ink active:bg-sky");

/** Visit log: appointments whose time has passed, newest first, with the attendance of the period (real backend). */
export default async function VisitsPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ ctx, t, base }, sp, tp, ts, locale] = await Promise.all([pageContext(params), searchParams, getTranslations("pt"), getTranslations("app.status"), getLocale()]);
  if (!can(ctx, "patients.read") || !can(ctx, "appointments.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const now = new Date();
  const today = localDate(now, tz);
  const q = parseVisitQuery(sp);
  const own = scopedDoctorId(ctx);
  const doctors = own ? [] : (await listDoctors(ctx)).filter((d) => d.isActive);
  if (!doctors.some((d) => d.id === q.doctor)) q.doctor = "";
  const [from] = visitRange(q.period, today);
  const visitsBase = `${base}/patients/visits`;
  const past = (await listAppointments(ctx, { from: zonedToUtc(from, "00:00", tz), to: zonedToUtc(addDaysISO(today, 1), "00:00", tz), doctorId: q.doctor || undefined }))
    .filter((a) => a.startsAt.getTime() <= now.getTime())
    .reverse();
  const counts = Object.fromEntries(VISIT_STATUSES.map((s) => [s, past.filter((a) => a.status === s).length])) as Record<(typeof VISIT_STATUSES)[number], number>;
  const rated = counts.completed + counts.no_show;
  const result = paginate(q.status ? past.filter((a) => a.status === q.status) : past, q.page, PAGE);
  const cell = "min-w-0 @min-[46rem]:table-cell @min-[46rem]:border-t @min-[46rem]:border-line/50 @min-[46rem]:py-3 @min-[46rem]:pe-4 @min-[46rem]:align-middle";
  const labels = { list: tp("list"), files: tp("files"), visits: tp("visits"), new: tp("add") };

  return (
    <div className="@container text-ink" data-testid="pt-visits">
      <PtHeader title={tp("visits")} lead={tp("v.lead")} base={base} current="visits" canAdd={can(ctx, "patients.manage")} labels={labels} />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <nav aria-label={tp("v.period.label")} className="flex flex-wrap gap-1">
          {VISIT_PERIODS.map((p) => (
            <Link key={p} scroll={false} href={visitHref(visitsBase, q, { period: p })} aria-current={q.period === p ? "true" : undefined} className={tab(q.period === p)}>{tp(`v.period.${p}`)}</Link>
          ))}
        </nav>
        {doctors.length > 1 && (
          <SelectNav label={tp("v.doctor")} value={q.doctor} options={[
            { value: "", label: tp("v.anyDoctor"), href: visitHref(visitsBase, q, { doctor: "" }) },
            ...doctors.map((d) => ({ value: d.id, label: d.displayName, href: visitHref(visitsBase, q, { doctor: d.id }) })),
          ]} />
        )}
      </div>

      <section aria-labelledby="found" className="mt-5 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6">
        <nav aria-label={tp("v.status")} className="-mx-1 flex flex-wrap gap-1">
          <Link scroll={false} href={visitHref(visitsBase, q, { status: "" })} aria-current={!q.status ? "true" : undefined} className={tab(!q.status)}>
            {tp("v.any")} <span className="tabular-nums">{f.n(past.length)}</span>
          </Link>
          {VISIT_STATUSES.map((s) => (
            <Link key={s} scroll={false} href={visitHref(visitsBase, q, { status: s })} aria-current={q.status === s ? "true" : undefined} className={tab(q.status === s)}>
              {ts(s)} <span className="tabular-nums">{f.n(counts[s])}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-5 mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="found" aria-live="polite" className="text-lg font-semibold">{tp("v.found", { n: f.n(result.total) })}</h2>
          {rated > 0 && <p className="text-muted" title={tp("v.rateHint")}>{tp("v.rate", { p: f.pct(counts.completed / rated) })}</p>}
        </div>

        {result.total === 0 ? <Empty>{tp("v.empty")}</Empty> : (
          <table aria-label={tp("v.table")} className="block w-full @min-[46rem]:table">
            <thead className="sr-only @min-[46rem]:not-sr-only @min-[46rem]:table-header-group">
              <tr>{(["time", "patient", "service", "doctor", "state"] as const).map((c) => <th key={c} scope="col" className="pe-4 pb-2 text-start text-sm font-normal text-muted">{tp(`v.col.${c}`)}</th>)}</tr>
            </thead>
            <tbody className="block @min-[46rem]:table-row-group">
              {result.rows.map((a) => (
                <tr key={a.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-y-0.5 border-t border-line/50 py-4 @min-[46rem]:table-row @min-[46rem]:border-0">
                  <td className={cn(cell, "row-span-4")}>
                    <Link href={`${base}/appointments/${a.id}`} className="block text-lg leading-tight font-semibold tabular-nums hover:underline">{f.time(a.startsAt)}</Link>
                    <span className="block text-sm whitespace-nowrap text-muted">{localDate(a.startsAt, tz) === today ? tp("today") : f.day(a.startsAt, now)}</span>
                  </td>
                  <th scope="row" className={cn(cell, "col-start-2 text-start font-normal")}>
                    <Link href={`${base}/patients/${a.patientId}`} className="font-medium text-primary underline-offset-4 hover:underline"><bdi>{a.patientName}</bdi></Link>
                  </th>
                  <td className={cn(cell, "col-start-2")}><bdi>{a.serviceName}</bdi></td>
                  <td className={cn(cell, "col-start-2 text-muted @min-[46rem]:text-ink")}><bdi>{a.doctorName}</bdi></td>
                  <td className={cn(cell, "col-start-2 pt-1 @min-[46rem]:pt-3")}><ApptStatusBadge value={a.status as ApptStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={result.page} pages={result.pages} number={f.n} to={(n) => visitHref(visitsBase, q, { page: n })} />
      </section>
    </div>
  );
}
