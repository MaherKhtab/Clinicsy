import { CalendarDays, ChevronLeft, ChevronRight, Download, Plus } from "lucide-react";
import Link from "next/link";
import { NoPermission } from "@/components/ui";
import { button } from "@/components/ui/button";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { paginate } from "@/lib/url";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can, scopedDoctorId } from "@/modules/rbac/policy";
import { listAppointments, searchAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listServices } from "@/modules/services/service";
import { listBranches } from "@/modules/branches/service";
import { shortName } from "@/modules/dashboard/service";
import { formats } from "@/features/clinic-dashboard/format";
import { StatusBadge, type ApptStatus } from "@/features/clinic-dashboard/status";
import { Filters, SearchBox } from "@/features/clinic-appointments/list-tools";
import { PAGE_SIZE, PERIODS, STATUSES, apHref, dayRange, filterRows, parseApQuery, type ApRow } from "@/features/clinic-appointments/query";
import { readApSearch } from "./search";

type Search = Record<string, string | string[] | undefined>;
const tab = (on: boolean) => cn("flex min-h-11 grow items-center justify-center gap-2 rounded-full px-4 whitespace-nowrap transition-colors sm:grow-0", on ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky/60 hover:text-ink active:bg-sky");
const soon = "inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-full border border-field px-4 text-muted opacity-70";

/** Appointments list in the workspace look, on the real backend (spec 2026-12-12-clinic-appointments-design.md). */
export default async function AppointmentsPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ slug, ctx, t, i18n, base }, sp, search] = await Promise.all([pageContext(params), searchParams, readApSearch()]);
  if (!can(ctx, "appointments.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = formats(i18n.intl, tz);
  const today = localDate(new Date(), tz);
  const q = parseApQuery(sp);
  const listBase = `${base}/appointments`;
  const doctorOnly = scopedDoctorId(ctx) !== null;
  const fullNames = can(ctx, "patients.read");
  const [from, to] = dayRange(q, today);

  const [doctors, services, branches, raw] = await Promise.all([
    doctorOnly ? null : listDoctors(ctx),
    listServices(ctx),
    listBranches(ctx),
    search ? searchAppointments(ctx, search, 50) : listAppointments(ctx, { from: zonedToUtc(from, "00:00", tz), to: zonedToUtc(addDaysISO(to, 1), "00:00", tz) }),
  ]);
  // listAppointments / searchAppointments return names, not service (and for search, branch) ids: matched by name.
  const idOf = (list: { id: string; name: string }[], name: string) => list.find((x) => x.name === name)?.id;
  const rows: ApRow[] = (raw as (typeof raw[number] & { endsAt?: Date; branchId?: string })[]).map((a) => ({
    id: a.id, startsAt: a.startsAt, endsAt: a.endsAt ?? null, status: a.status, doctorId: a.doctorId,
    doctorName: a.doctorName, serviceName: a.serviceName, branchName: a.branchName, patientName: a.patientName,
    serviceId: idOf(services, a.serviceName), branchId: a.branchId ?? idOf(branches, a.branchName),
  }));
  const found = filterRows(rows, q);
  const result = paginate(found.rows, q.page, PAGE_SIZE);
  const filtered = Boolean(q.from || q.to || q.doctor || q.service || q.branch || q.status);
  const custom = Boolean(q.from || q.to);
  const cell = "min-w-0 @min-[46rem]:table-cell @min-[46rem]:border-t @min-[46rem]:border-line/50 @min-[46rem]:py-3 @min-[46rem]:pe-4 @min-[46rem]:align-middle";
  const minutes = (r: ApRow) => (r.endsAt ? Math.round((r.endsAt.getTime() - r.startsAt.getTime()) / 60000) : null);

  return (
    <div className="@container text-ink" data-testid="ap-list">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{t("ap.title")}</h1>
          <p className="text-muted">{t("ap.zone", { zone: tz })}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link href={`${listBase}/calendar`} className={button("quiet", "grow rounded-full")}><CalendarDays aria-hidden className="size-5" strokeWidth={1.75} />{t("ap.calendar")}</Link>
          {can(ctx, "appointments.create") && <Link href={`${listBase}/new`} className={button("primary", "grow rounded-full")}><Plus aria-hidden className="size-5" />{t("ap.new")}</Link>}
        </div>
      </header>

      <div className="mt-6 grid gap-4">
        <SearchBox key={search} slug={slug} value={search} texts={{ label: t("ap.search.label"), submit: t("ap.search.submit"), clear: t("ap.search.clear") }} />
        {!search && (
          <nav aria-label={t("ap.period.label")} className="flex flex-wrap gap-1">
            {PERIODS.map((p) => (
              <Link key={p} scroll={false} href={apHref(listBase, q, { period: p, from: "", to: "" })} aria-current={!custom && q.period === p ? "true" : undefined} className={tab(!custom && q.period === p)}>
                {t(`ap.period.${p}`)}
              </Link>
            ))}
          </nav>
        )}
        <Filters
          base={listBase} query={q}
          doctors={doctors?.filter((d) => d.isActive).map((d) => ({ id: d.id, name: d.displayName })) ?? null}
          services={services.filter((s) => s.isActive).map((s) => ({ id: s.id, name: s.name }))}
          branches={branches.map((b) => ({ id: b.id, name: b.name }))}
          texts={{ label: t("ap.filter.label"), from: t("ap.period.from"), to: t("ap.period.to"), any: t("ap.filter.any"), doctor: t("ap.filter.doctor"), service: t("ap.filter.service"), branch: t("ap.filter.branch") }}
        />
      </div>

      <section aria-labelledby="found" className="mt-5 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6">
        <nav aria-label={t("ap.filter.status")} className="-mx-1 flex flex-wrap gap-1">
          <Link scroll={false} href={apHref(listBase, q, { status: "" })} aria-current={!q.status ? "true" : undefined} className={tab(!q.status)}>
            {t("ap.filter.any")} <span className="tabular-nums">{f.n(found.all)}</span>
          </Link>
          {STATUSES.map((s) => (
            <Link key={s} scroll={false} href={apHref(listBase, q, { status: s })} aria-current={q.status === s ? "true" : undefined} className={tab(q.status === s)}>
              {t(`status.${s}`)} <span className="tabular-nums">{f.n(found.counts[s])}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-5 mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div>
            <h2 id="found" data-testid="ap-found" aria-live="polite" className="text-lg font-semibold">{t("ap.found", { n: f.n(result.total) })}</h2>
            <p className="text-muted">{search ? t("ap.search.on", { q: search }) : t("ap.range", { from: f.short(from), to: f.short(to) })}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {filtered && (
              <Link scroll={false} href={apHref(listBase, q, { from: "", to: "", doctor: "", service: "", branch: "", status: "" })} className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">
                {t("ap.filter.reset")}
              </Link>
            )}
            {can(ctx, "patients.read") && (
              <span aria-disabled="true" title={t("ap.soon")} className={soon}>
                <Download aria-hidden className="size-5" strokeWidth={1.75} />{t("ap.export")}
                <span className="rounded-full bg-warn px-2 py-0.5 text-xs font-medium text-warn-ink">{t("ap.soon")}</span>
              </span>
            )}
          </div>
        </div>

        {result.total === 0 ? <Empty>{t(filtered || search ? "ap.empty.filtered" : "ap.empty.none")}</Empty> : (
          <div className="@container">
            <table className="block w-full @min-[46rem]:table">
              <thead className="sr-only @min-[46rem]:not-sr-only @min-[46rem]:table-header-group">
                <tr>
                  {(["time", "patient", "service", "doctor", "status"] as const).map((c) => <th key={c} scope="col" className="pe-4 pb-2 text-start text-sm font-normal text-muted">{t(`ap.col.${c}`)}</th>)}
                  <th scope="col"><span className="sr-only">{t("ap.details")}</span></th>
                </tr>
              </thead>
              <tbody className="block @min-[46rem]:table-row-group">
                {result.rows.map((a) => {
                  const day = localDate(a.startsAt, tz);
                  const name = fullNames ? a.patientName : shortName(a.patientName);
                  const m = minutes(a);
                  return (
                    <tr key={a.id} className="relative grid grid-cols-[5.5rem_minmax(0,1fr)] gap-y-0.5 border-t border-line/50 py-4 transition-colors hover:bg-sky/25 @min-[46rem]:table-row @min-[46rem]:border-0">
                      <td className={cn(cell, "row-span-3")}>
                        <span className="block text-lg leading-tight font-semibold tabular-nums">{f.time(a.startsAt)}</span>
                        <span className="block text-sm whitespace-nowrap text-muted">{day === today ? t("ap.today") : f.short(day)}</span>
                      </td>
                      <th scope="row" className={cn(cell, "text-start font-normal")}>
                        <Link href={`${listBase}/${a.id}`} aria-label={t("ap.open", { name })} className="font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
                          <bdi>{name}</bdi>
                        </Link>
                      </th>
                      <td className={cn(cell, "col-start-2")}>
                        <bdi>{a.serviceName}</bdi>
                        {m !== null && <span className="ms-2 text-sm text-muted @min-[46rem]:ms-0 @min-[46rem]:block">{t("ap.minutes", { n: m })}</span>}
                      </td>
                      <td className={cn(cell, "col-start-2")}>
                        <bdi>{a.doctorName}</bdi>
                        {branches.length > 1 && <bdi className="ms-2 text-sm text-muted @min-[46rem]:ms-0 @min-[46rem]:block">{a.branchName}</bdi>}
                      </td>
                      <td className={cn(cell, "col-start-2")}><StatusBadge value={a.status as ApptStatus} t={t} /></td>
                      <td className={cn(cell, "col-start-2 pt-2 @min-[46rem]:pe-0 @min-[46rem]:text-end")}>
                        <Link href={`${listBase}/${a.id}`} tabIndex={-1} aria-hidden className="relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-field px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-sky active:bg-sky">
                          {t("ap.details")}<ChevronRight className="size-4 rtl:-scale-x-100" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {result.pages > 1 && (
          <nav aria-label={t("ap.found", { n: f.n(result.total) })} className="mt-4 flex items-center justify-center gap-3">
            <Link aria-disabled={result.page <= 1} href={apHref(listBase, q, { page: Math.max(1, result.page - 1) })} className={cn("grid size-11 place-items-center rounded-full ring-1 ring-line/60 hover:bg-sky", result.page <= 1 && "pointer-events-none opacity-40")}>
              <ChevronLeft aria-hidden className="size-5 rtl:-scale-x-100" />
            </Link>
            <span dir="ltr" className="tabular-nums">{f.n(result.page)} / {f.n(result.pages)}</span>
            <Link aria-disabled={result.page >= result.pages} href={apHref(listBase, q, { page: Math.min(result.pages, result.page + 1) })} className={cn("grid size-11 place-items-center rounded-full ring-1 ring-line/60 hover:bg-sky", result.page >= result.pages && "pointer-events-none opacity-40")}>
              <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
            </Link>
          </nav>
        )}
      </section>
    </div>
  );
}
