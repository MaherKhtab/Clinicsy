import { Plus } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { button } from "@/components/ui/button";
import { Match } from "@/components/ui/match";
import { Pager } from "@/components/ui/pager";
import { Empty } from "@/components/ui/panel";
import { LinkPending } from "@/features/owner-shell/link-pending";
import { createFormat, type Format } from "@/features/overview/format";
import { fold } from "@/lib/text";
import { cn } from "@/lib/utils";
import { AccountBadge, SiteBadge, SubscriptionBadge } from "./badges";
import { accountStatuses, type Actor, type State } from "./contract";
import { FiltersBar } from "./filters-bar";
import { href, queryClinics, type ClinicRow, type Filters } from "./query";
import { RowMenu } from "./row-menu";

export function ClinicsListPage({ state, filters, actor }: { state: State; filters: Filters; actor: Actor }) {
  const t = useTranslations();
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const result = queryClinics(state, filters);
  const filtered = Boolean(filters.q || filters.account || filters.subscription || filters.plan || filters.from || filters.to);
  const canCreate = actor.permissions.includes("clinics.create");
  const tabs = [["", t("clinics.filters.any"), result.all], ...accountStatuses.map((s) => [s, t(`clinics.account.${s}`), result.counts[s]])] as [Filters["account"], string, number][];

  return (
    <div className="@container">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{t("nav.clinics.label")}</h1>
          <p className="mt-1 max-w-[60ch] text-muted">
            {state.overview.source.kind === "demo" && <strong className="me-2 rounded-md bg-warn px-2 py-0.5 font-medium text-warn-ink">{t("overview.source.demo")}</strong>}
            {t("clinics.sub")}
          </p>
        </div>
        {canCreate ? (
          <Link href="/owner/clinics/new" className={button("primary", "w-full sm:w-auto")}><Plus aria-hidden className="size-5" />{t("clinics.create")}</Link>
        ) : (
          <p className="text-sm text-muted">{t("clinics.noCreate")}</p>
        )}
      </header>

      <div className="mt-6"><FiltersBar filters={filters} plans={state.overview.plans} /></div>

      <nav aria-label={t("clinics.filters.account")} className="mt-4 flex flex-wrap gap-1 rounded-xl bg-paper p-1">
        {tabs.filter(([id, , n]) => id !== "deleted" || n > 0 || filters.account === "deleted").map(([id, label, n]) => (
          <Link
            key={id}
            href={href(filters, { account: id })}
            scroll={false}
            aria-current={filters.account === id ? "true" : undefined}
            className={cn(
              "relative flex min-h-11 grow items-center justify-center gap-2 rounded-lg px-3 transition-colors sm:grow-0 sm:px-4",
              filters.account === id ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink active:bg-sky",
            )}
          >
            {label} <span className="tabular-nums">{f.number(n)}</span>
            <span className="absolute inset-x-0 bottom-2 flex"><LinkPending /></span>
          </Link>
        ))}
      </nav>

      <section aria-labelledby="results" className="mt-4 rounded-2xl bg-paper p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="results" aria-live="polite" className="text-lg font-semibold">{t("clinics.filters.found", { v: f.number(result.total) })}</h2>
          {filtered && <Link href="/owner/clinics" className="-my-2.5 inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{t("clinics.filters.reset")}</Link>}
        </div>
        {result.rows.length ? <Table rows={result.rows} q={filters.q} f={f} plans={state.overview.plans} /> : <Empty>{t(filtered ? "clinics.empty.filtered" : "clinics.empty.none")}</Empty>}
        <Pager page={result.page} pages={result.pages} number={f.number} to={(page) => href(filters, { page })} />
      </section>
    </div>
  );
}

/** ينكسر السطر بعد @ وليس وسط الكلمة. */
function Email({ text, q }: { text: string; q: string }) {
  if (fold(text).includes(fold(q)) && q) return <Match text={text} q={q} />;
  const at = text.indexOf("@") + 1;
  return <>{text.slice(0, at)}<wbr /><span className="inline-block max-w-full">{text.slice(at)}</span></>;
}

function Table({ rows, q, f, plans }: { rows: ClinicRow[]; q: string; f: Format; plans: State["overview"]["plans"] }) {
  const t = useTranslations("clinics");
  const cols = ["clinic", "contact", "subscription", "site", "account", "created", "activity"] as const;
  const cell = "@min-[52rem]:table-cell @min-[52rem]:py-3 @min-[52rem]:pe-3 @min-[52rem]:align-top";
  const label = "text-sm text-muted @min-[52rem]:sr-only";
  return (
    <table role="table" className="block w-full text-start @min-[52rem]:table @min-[52rem]:text-sm">
      <thead role="rowgroup" className="sr-only @min-[52rem]:not-sr-only @min-[52rem]:table-header-group">
        <tr role="row">
          {cols.map((c) => <th key={c} role="columnheader" scope="col" className="pe-3 pb-2 text-start align-bottom font-normal text-muted">{t(`columns.${c}`)}</th>)}
          <th role="columnheader" scope="col"><span className="sr-only">{t("columns.actions")}</span></th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block @min-[52rem]:table-row-group">
        {rows.map(({ profile: p, subscription: s, ...c }) => (
          <tr key={c.id} role="row" className="relative grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line/50 py-4 @min-[52rem]:table-row">
            <th role="rowheader" scope="row" className={cn("col-span-2 min-w-0 pe-12 text-start font-normal", cell)}>
              <Link href={`/owner/clinics/${c.id}`} className="inline-block py-0.5 text-base font-medium underline-offset-4 hover:underline @min-[52rem]:text-sm"><bdi><Match text={c.name} q={q} /></bdi></Link>
              <span className="block text-muted"><bdi><Match text={p.code} q={q} /></bdi></span>
            </th>
            <td role="cell" className={cn("col-span-2 min-w-0", cell)}>
              <span className="block">{t(`specialty.${p.specialty}`)}</span>
              <span className="block text-muted [overflow-wrap:anywhere]"><bdi>{p.email ? <Email text={p.email} q={q} /> : t("detail.none")}</bdi></span>
            </td>
            <td role="cell" className={cn("min-w-0", cell)}>
              <span className={cn(label, "block")}>{t("columns.subscription")}</span>
              <SubscriptionBadge value={s?.status} />
              <span className="block text-muted"><bdi>{plans.find((x) => x.id === s?.planId)?.name}</bdi></span>
            </td>
            <td role="cell" className={cn("min-w-0", cell)}><span className={cn(label, "block")}>{t("columns.site")}</span><SiteBadge value={p.site} /></td>
            <td role="cell" className={cn("min-w-0", cell)}><span className={cn(label, "block")}>{t("columns.account")}</span><AccountBadge value={p.account} /></td>
            <td role="cell" className={cn("min-w-0", cell)}><span className={cn(label, "block")}>{t("columns.created")}</span><time dateTime={c.createdAt}>{f.fullDay(c.createdAt)}</time></td>
            <td role="cell" className={cn("min-w-0", cell)}><span className={cn(label, "block")}>{t("columns.activity")}</span><time dateTime={p.lastActivity}>{f.fullDay(p.lastActivity)}</time></td>
            <td role="cell" className="absolute end-0 top-2 @min-[52rem]:static @min-[52rem]:table-cell @min-[52rem]:py-1 @min-[52rem]:align-top"><RowMenu id={c.id} name={c.name} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
