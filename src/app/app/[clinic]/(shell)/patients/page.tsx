import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { Pager } from "@/components/ui/pager";
import { cn } from "@/lib/utils";
import { paginate } from "@/lib/url";
import { localDate } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { ptSearchAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { listPatientsOverview } from "@/modules/patients/service";
import { SearchBox } from "@/features/clinic-appointments/list-tools";
import { ptFormat } from "@/features/clinic-patients/format";
import { PtHeader } from "@/features/clinic-patients/header";
import { PT_PAGE_SIZE, PT_SORTS, PT_VIEWS, ageOn, countViews, inView, missingOf, parsePtQuery, ptHref, sortRows } from "@/features/clinic-patients/query";
import { readPtSearch } from "./search";

type Search = Record<string, string | string[] | undefined>;
const tab = (on: boolean) => cn("flex min-h-11 grow items-center justify-center gap-2 rounded-full px-4 whitespace-nowrap transition-colors sm:grow-0", on ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky/60 hover:text-ink active:bg-sky");

/** Patient list in the workspace look, on the real backend (listPatientsOverview). The search text never enters the URL. */
export default async function PatientsPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ slug, ctx, t, base }, sp, search, tp, locale] = await Promise.all([pageContext(params), searchParams, readPtSearch(), getTranslations("pt"), getLocale()]);
  if (!can(ctx, "patients.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const now = new Date();
  const today = localDate(now, tz);
  const q = parsePtQuery(sp);
  const listBase = `${base}/patients`;
  const all = await listPatientsOverview(ctx, search || undefined);
  const counts = countViews(all, now);
  const result = paginate(sortRows(all.filter((r) => inView(r, q.view, now)), q.sort, locale), q.page, PT_PAGE_SIZE);
  const cell = "min-w-0 @min-[48rem]:table-cell @min-[48rem]:border-t @min-[48rem]:border-line/50 @min-[48rem]:py-3 @min-[48rem]:pe-4 @min-[48rem]:align-middle";
  const labels = { list: tp("list"), files: tp("files"), visits: tp("visits"), new: tp("add") };

  return (
    <div className="@container text-ink" data-testid="pt-list">
      <PtHeader title={tp("title")} lead={tp("lead")} base={base} current="list" canAdd={can(ctx, "patients.manage")} labels={labels} />

      <div className="mt-6 grid gap-4">
        <SearchBox key={search} slug={slug} value={search} action={ptSearchAction.bind(null, slug)} testId="pt-search" texts={{ label: tp("search.label"), submit: tp("search.submit"), clear: tp("search.clear") }} />
      </div>

      <section aria-labelledby="found" className="mt-5 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6">
        <nav aria-label={tp("view.label")} className="-mx-1 flex flex-wrap gap-1">
          {PT_VIEWS.map((v) => (
            <Link key={v} scroll={false} href={ptHref(listBase, q, { view: v })} aria-current={q.view === v ? "true" : undefined} className={tab(q.view === v)}>
              {tp(`view.${v}`)} <span className="tabular-nums">{f.n(counts[v])}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-5 mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div>
            <h2 id="found" data-testid="pt-found" aria-live="polite" className="text-lg font-semibold">{tp("found", { n: f.n(result.total) })}</h2>
            {search && <p className="text-muted">{tp("search.on", { q: `⁨${search}⁩` })}</p>}
          </div>
          <nav aria-label={tp("sort.label")} className="flex flex-wrap items-center gap-1 text-sm">
            <span className="me-1 text-muted">{tp("sort.label")}</span>
            {PT_SORTS.map((s) => (
              <Link key={s} scroll={false} href={ptHref(listBase, q, { sort: s })} aria-current={q.sort === s ? "true" : undefined}
                className={cn("inline-flex min-h-11 items-center rounded-full px-3 transition-colors", q.sort === s ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/60 hover:text-ink")}>
                {tp(`sort.${s}`)}
              </Link>
            ))}
          </nav>
        </div>

        {result.total === 0 ? <Empty>{tp(search ? "empty.search" : q.view !== "all" ? "empty.filtered" : "empty.none")}</Empty> : (
          <table aria-label={tp("table")} className="block w-full @min-[48rem]:table">
            <thead className="sr-only @min-[48rem]:not-sr-only @min-[48rem]:table-header-group">
              <tr>
                {(["patient", "contact", "last", "next", "visits"] as const).map((c) => <th key={c} scope="col" className="pe-4 pb-2 text-start text-sm font-normal text-muted">{tp(`col.${c}`)}</th>)}
                <th scope="col"><span className="sr-only">{tp("file")}</span></th>
              </tr>
            </thead>
            <tbody className="block @min-[48rem]:table-row-group">
              {result.rows.map((p) => {
                const age = ageOn(p.dateOfBirth, today);
                const gaps = missingOf(p);
                return (
                  <tr key={p.id} className="relative grid gap-y-1 border-t border-line/50 py-4 transition-colors hover:bg-sky/25 @min-[48rem]:table-row @min-[48rem]:border-0">
                    <th scope="row" className={cn(cell, "text-start font-normal")}>
                      <Link href={`${listBase}/${p.id}`} aria-label={tp("open", { name: p.fullName })} className="font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
                        <bdi>{p.fullName}</bdi>
                      </Link>
                      <span className="block text-sm text-muted">
                        {age !== null && tp("age", { n: f.n(age) })}
                        {gaps.length > 0 && <span className={cn("rounded-full bg-warn px-2 py-0.5 text-xs font-medium text-warn-ink", age !== null && "ms-2")}>{f.list(gaps.map((g) => tp(`missing.${g}`)))}</span>}
                      </span>
                    </th>
                    <td className={cell}>
                      {p.phone && <bdi dir="ltr" className="block tabular-nums rtl:text-end">{p.phone}</bdi>}
                      {p.email && <bdi dir="ltr" className="block truncate text-sm text-muted rtl:text-end">{p.email}</bdi>}
                      {!p.phone && !p.email && <span className="text-muted">—</span>}
                    </td>
                    <td className={cn(cell, "text-sm @min-[48rem]:text-base")}>
                      <span className="text-muted @min-[48rem]:hidden">{tp("col.last")}: </span>
                      {p.lastVisitAt ? f.day(p.lastVisitAt, now) : <span className="text-muted">{tp("never")}</span>}
                    </td>
                    <td className={cn(cell, "text-sm @min-[48rem]:text-base")}>
                      <span className="text-muted @min-[48rem]:hidden">{tp("col.next")}: </span>
                      {p.nextAt ? <span>{localDate(p.nextAt, tz) === today ? tp("today") : f.day(p.nextAt, now)} <span className="tabular-nums text-muted">{f.time(p.nextAt)}</span></span> : <span className="text-muted">{tp("noNext")}</span>}
                    </td>
                    <td className={cn(cell, "text-sm @min-[48rem]:text-base")}>
                      <span className="tabular-nums">{tp("visitsN", { n: p.visits })}</span>
                      {p.noShows > 0 && <span className="ms-2 text-sm text-muted @min-[48rem]:ms-0 @min-[48rem]:block">{tp("noShowsN", { n: f.n(p.noShows) })}</span>}
                    </td>
                    <td className={cn(cell, "pt-2 @min-[48rem]:pe-0 @min-[48rem]:text-end")}>
                      <Link href={`${listBase}/${p.id}`} tabIndex={-1} aria-hidden className="relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-field px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-sky active:bg-sky">
                        {tp("file")}<ChevronRight className="size-4 rtl:-scale-x-100" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <Pager page={result.page} pages={result.pages} number={f.n} to={(n) => ptHref(listBase, q, { page: n })} />
      </section>
    </div>
  );
}
