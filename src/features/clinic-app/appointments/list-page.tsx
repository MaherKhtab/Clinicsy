import { CalendarDays, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { button } from "@/components/ui/button";
import { Match } from "@/components/ui/match";
import { Pager } from "@/components/ui/pager";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { scope, shortName } from "../compute";
import { can, statuses, type Workspace } from "../contract";
import { ApptStatusBadge } from "../dashboard/appt-status";
import { dashboardHref, dashboardQuery } from "../query";
import type { Membership } from "../store";
import { clock, dayFormat, minutesOf } from "../time";
import { offsetLabel, toZoned } from "../zone";
import { ExportButton, Filters, SearchBox } from "./list-tools";
import { BASE, EXPORT_MAX, findAppointments, listHref, page, periods, type ListQuery } from "./query";
import { ZoneNote } from "./zone-note";

const tab = (on: boolean) => cn("flex min-h-11 grow items-center justify-center gap-2 rounded-full px-4 whitespace-nowrap transition-colors sm:grow-0", on ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky/60 hover:text-ink active:bg-sky");

export const zoneOf = (w: Workspace, day: string, start: number) => {
  const z = toZoned(day, start, w.timeZone);
  return z.kind === "gap" ? "" : offsetLabel(z.offset);
};

export function ListPage({ workspace, member, query: q, search }: { workspace: Workspace; member: Membership; query: ListQuery; search: string }) {
  const t = useTranslations("appt");
  const status = useTranslations("app.status");
  const f = dayFormat(useLocale());
  const w = scope(workspace, member);
  const today = w.now.slice(0, 10);
  const found = findAppointments(w, q, search);
  const result = page(found.rows, q.page);
  const filtered = Boolean(q.from || q.to || q.doctor || q.service || q.branch || q.status || search);
  const custom = Boolean(q.from || q.to);
  const name = (list: { id: string; name: string }[], id: string) => list.find((x) => x.id === id)?.name ?? "";
  const full = (id: string) => w.patients[id]?.name ?? "";
  const last = workspace.exports.at(-1);
  const cell = "min-w-0 @min-[46rem]:table-cell @min-[46rem]:border-t @min-[46rem]:border-line/50 @min-[46rem]:py-3 @min-[46rem]:pe-4 @min-[46rem]:align-middle";

  return (
    <div className="@container">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{t("title")}</h1>
          <ZoneNote zone={w.timeZone} offset={zoneOf(w, today, minutesOf(w.now.slice(11)))} />
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link href={dashboardHref(dashboardQuery.parse({}), {}, "", `${BASE}/calendar`)} className={button("quiet", "grow rounded-full")}><CalendarDays aria-hidden className="size-5" strokeWidth={1.75} />{t("calendar")}</Link>
          {can.book(member.role) && <Link href={`${BASE}/new`} className={button("primary", "grow rounded-full")}><Plus aria-hidden className="size-5" />{t("new")}</Link>}
        </div>
      </header>

      <div className="mt-6 grid gap-4">
        <SearchBox key={search} clinicId={w.clinicId} value={search} />
        <nav aria-label={t("period.label")} className="flex flex-wrap gap-1">
          {periods.map((p) => <Link key={p} scroll={false} href={listHref(q, { period: p, from: "", to: "" })} aria-current={!custom && q.period === p ? "true" : undefined} className={tab(!custom && q.period === p)}>{t(`period.${p}`)}</Link>)}
        </nav>
        <Filters query={q} doctors={w.doctors} services={w.services} branches={w.branches} />
      </div>

      <section aria-labelledby="found" className="mt-5 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6">
        <nav aria-label={t("filter.status")} className="-mx-1 flex flex-wrap gap-1">
          <Link scroll={false} href={listHref(q, { status: "" })} aria-current={!q.status ? "true" : undefined} className={tab(!q.status)}>{t("filter.any")} <span className="tabular-nums">{f.n(found.all)}</span></Link>
          {statuses.map((s) => <Link key={s} scroll={false} href={listHref(q, { status: s })} aria-current={q.status === s ? "true" : undefined} className={tab(q.status === s)}>{status(s)} <span className="tabular-nums">{f.n(found.counts[s])}</span></Link>)}
        </nav>
        <div className="mt-5 mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div>
            <h2 id="found" aria-live="polite" className="text-lg font-semibold">{t("found", { n: f.n(result.total) })}</h2>
            {search && <p className="text-muted">{t("search.on", { q: `⁨${search}⁩` })}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4">
            {filtered && <Link scroll={false} href={listHref(q, { from: "", to: "", doctor: "", service: "", branch: "", status: "" })} className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{t("filter.reset")}</Link>}
            {can.export(member.role) && <ExportButton clinicId={w.clinicId} query={q} total={found.rows.length} max={EXPORT_MAX} last={last ? t("export.last", { actor: `⁨${last.actor}⁩`, at: `${f.short(last.at)} ${last.at.slice(11)}`, rows: last.rows }) : null} />}
          </div>
        </div>
        {result.total === 0 ? <Empty>{t(filtered ? "empty.filtered" : "empty.none")}</Empty> : (
          <div className="@container">
            <table role="table" aria-label={t("table")} className="block w-full @min-[46rem]:table">
              <thead role="rowgroup" className="sr-only @min-[46rem]:not-sr-only @min-[46rem]:table-header-group">
                <tr role="row">{(["time", "patient", "service", "doctor", "state"] as const).map((c) => <th key={c} role="columnheader" scope="col" className="pe-4 pb-2 text-start text-sm font-normal text-muted">{t(c)}</th>)}<th role="columnheader" scope="col"><span className="sr-only">{t("details")}</span></th></tr>
              </thead>
              <tbody role="rowgroup" className="block @min-[46rem]:table-row-group">
                {result.rows.map((a) => (
                  <tr key={a.id} role="row" className="relative grid grid-cols-[5.5rem_minmax(0,1fr)] gap-y-0.5 border-t border-line/50 py-4 transition-colors hover:bg-sky/25 @min-[46rem]:table-row @min-[46rem]:border-0">
                    <td role="cell" className={cn(cell, "row-span-3")}>
                      <span className="block text-lg leading-tight font-semibold tabular-nums">{clock(a.start)}</span>
                      <span className="block text-sm whitespace-nowrap text-muted">{a.day === today ? t("today") : f.short(a.day)}</span>
                    </td>
                    <th role="rowheader" scope="row" className={cn(cell, "text-start font-normal")}>
                      {/* الرابط يغطي الصف كله */}
                      <Link href={`${BASE}/${a.id}`} aria-label={t("open", { name: full(a.patientId), ref: a.ref })} className="font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
                        <bdi><Match text={can.book(member.role) ? full(a.patientId) : search ? full(a.patientId) : shortName(full(a.patientId))} q={search} /></bdi>
                      </Link>
                      <bdi dir="ltr" className="ms-2 text-sm text-muted tabular-nums @min-[46rem]:ms-0 @min-[46rem]:block rtl:text-end"><Match text={a.ref} q={search} /></bdi>
                    </th>
                    <td role="cell" className={cn(cell, "col-start-2")}><bdi>{name(w.services, a.serviceId)}</bdi><span className="ms-2 text-sm text-muted @min-[46rem]:ms-0 @min-[46rem]:block">{t("minutes", { n: a.duration })}</span></td>
                    <td role="cell" className={cn(cell, "col-start-2")}><bdi>{name(w.doctors, a.doctorId)}</bdi>{w.branches.length > 1 && <bdi className="ms-2 text-sm text-muted @min-[46rem]:ms-0 @min-[46rem]:block">{name(w.branches, a.branchId)}</bdi>}</td>
                    <td role="cell" className={cn(cell, "col-start-2")}>
                      <ApptStatusBadge value={a.status} />
                      {a.holdUntil && <span className="mt-0.5 block text-sm text-muted">{t("holdUntil", { at: `${a.holdUntil.startsWith(today) ? "" : `${f.short(a.holdUntil)} `}${a.holdUntil.slice(11)}` })}</span>}
                    </td>
                    <td role="cell" className={cn(cell, "col-start-2 pt-2 @min-[46rem]:pe-0 @min-[46rem]:text-end")}>
                      <Link href={`${BASE}/${a.id}`} tabIndex={-1} aria-hidden className="relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-field px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-sky active:bg-sky">{t("details")}<ChevronRight className="size-4 rtl:-scale-x-100" /></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={result.page} pages={result.pages} number={f.n} to={(n) => listHref(q, { page: n })} />
      </section>
    </div>
  );
}
