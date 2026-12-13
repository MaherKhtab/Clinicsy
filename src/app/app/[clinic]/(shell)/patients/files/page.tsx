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
import { PT_VIEWS, ageOn, countViews, inView, initials, missingOf, parsePtQuery, ptHref, sortRows } from "@/features/clinic-patients/query";
import { readPtSearch } from "../search";

type Search = Record<string, string | string[] | undefined>;
const FILES_PAGE = 12;
const tab = (on: boolean) => cn("flex min-h-11 grow items-center justify-center gap-2 rounded-full px-4 whitespace-nowrap transition-colors sm:grow-0", on ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky/60 hover:text-ink active:bg-sky");

/** Patient files: one card per patient (identity, completeness, appointment figures), each opening the file. */
export default async function PatientFilesPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ slug, ctx, t, base }, sp, search, tp, locale] = await Promise.all([pageContext(params), searchParams, readPtSearch(), getTranslations("pt"), getLocale()]);
  if (!can(ctx, "patients.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const now = new Date();
  const today = localDate(now, tz);
  const q = parsePtQuery(sp);
  const filesBase = `${base}/patients/files`;
  const all = await listPatientsOverview(ctx, search || undefined);
  const counts = countViews(all, now);
  const result = paginate(sortRows(all.filter((r) => inView(r, q.view, now)), q.sort, locale), q.page, FILES_PAGE);
  const labels = { list: tp("list"), files: tp("files"), visits: tp("visits"), new: tp("add") };

  return (
    <div className="@container text-ink" data-testid="pt-files">
      <PtHeader title={tp("files")} lead={tp("filesPage.lead")} base={base} current="files" canAdd={can(ctx, "patients.manage")} labels={labels} />
      <div className="mt-6 grid gap-4">
        <SearchBox key={search} slug={slug} value={search} action={ptSearchAction.bind(null, slug)} testId="pt-search" texts={{ label: tp("search.label"), submit: tp("search.submit"), clear: tp("search.clear") }} />
        <nav aria-label={tp("view.label")} className="flex flex-wrap gap-1">
          {PT_VIEWS.map((v) => (
            <Link key={v} scroll={false} href={ptHref(filesBase, q, { view: v })} aria-current={q.view === v ? "true" : undefined} className={tab(q.view === v)}>
              {tp(`view.${v}`)} <span className="tabular-nums">{f.n(counts[v])}</span>
            </Link>
          ))}
        </nav>
      </div>

      <h2 aria-live="polite" className="mt-6 mb-3 text-lg font-semibold">{tp("found", { n: f.n(result.total) })}</h2>
      {result.total === 0 ? <div className="rounded-[20px] bg-paper p-6"><Empty>{tp(search ? "empty.search" : q.view !== "all" ? "empty.filtered" : "empty.none")}</Empty></div> : (
        <ul className="grid gap-4 @min-[40rem]:grid-cols-2 @min-[68rem]:grid-cols-3">
          {result.rows.map((p) => {
            const age = ageOn(p.dateOfBirth, today);
            const gaps = missingOf(p);
            const figures: [string, string][] = [
              [tp("filesPage.visitsLabel"), f.n(p.visits)],
              [tp("filesPage.lastLabel"), p.lastVisitAt ? f.day(p.lastVisitAt, now) : "—"],
              [tp("filesPage.nextLabel"), p.nextAt ? f.day(p.nextAt, now) : "—"],
            ];
            return (
              <li key={p.id} className="relative flex flex-col rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-18px_rgb(14_28_47/.35)]">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-sky text-lg font-semibold text-primary">{initials(p.fullName)}</span>
                  <div className="min-w-0">
                    <Link href={`${base}/patients/${p.id}`} aria-label={tp("open", { name: p.fullName })} className="block truncate text-lg font-semibold after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
                      <bdi>{p.fullName}</bdi>
                    </Link>
                    <p className="truncate text-sm text-muted">
                      {age !== null && <span>{tp("age", { n: f.n(age) })} · </span>}
                      <bdi dir="ltr" className="tabular-nums">{p.phone ?? p.email ?? "—"}</bdi>
                    </p>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-ground/60 p-3 text-center">
                  {figures.map(([label, value]) => (
                    <div key={label} className="min-w-0"><dt className="truncate text-xs text-muted">{label}</dt><dd className="truncate font-medium tabular-nums">{value}</dd></div>
                  ))}
                </dl>
                <p className={cn("mt-3 self-start rounded-full px-3 py-1 text-xs font-medium", gaps.length ? "bg-warn text-warn-ink" : "bg-good text-good-ink")}>
                  {gaps.length ? f.list(gaps.map((g) => tp(`missing.${g}`))) : tp("filesPage.complete")}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4"><Pager page={result.page} pages={result.pages} number={f.n} to={(n) => ptHref(filesBase, q, { page: n })} /></div>
    </div>
  );
}
