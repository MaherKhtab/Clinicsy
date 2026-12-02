import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { z } from "zod";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { Facts } from "@/components/ui/facts";
import { Match } from "@/components/ui/match";
import { Pager } from "@/components/ui/pager";
import { Empty, Panel } from "@/components/ui/panel";
import { UrlFilters } from "@/components/ui/url-filters";
import type { State } from "@/features/clinics/contract";
import { createFormat } from "@/features/overview/format";
import { buildHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { buildBilling, invoiceStatuses, type Invoice } from "./model";
import { clinicNames, queryInvoices, type invoiceFilters } from "./query";
import { AttemptRow, BillingHead, InvoiceBadge, Results, TaxText, textLink } from "./shared";

const base = "/owner/invoices";

export function InvoicesPage({ state, filters }: { state: State; filters: z.infer<typeof invoiceFilters> }) {
  const t = useTranslations("billing");
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const name = clinicNames(state);
  const result = queryInvoices(state, buildBilling(state), filters);
  return (
    <div className="@container">
      <BillingHead current="invoices" demo={state.overview.source.kind === "demo"} />
      <div className="mt-4">
        <UrlFilters
          base={base}
          values={filters}
          label={t("filters.label")}
          search={t("search.invoices")}
          controls={[
            { type: "select", name: "status", label: t("filters.status"), any: t("filters.any"), options: invoiceStatuses.map((s) => [s, t(`invoiceStatus.${s}`)]) },
            { type: "date", name: "from", label: t("filters.from") },
            { type: "date", name: "to", label: t("filters.to") },
          ]}
        />
      </div>
      <Results total={result.total} filtered={Boolean(filters.q || filters.status || filters.from || filters.to)} base={base} none={t("invoices.none")} f={f}>
        <DataTable
          label={t("nav.invoices")}
          columns={(["number", "amount", "dates", "status", "reference", "file"] as const).map((key) => ({ key, label: t(`invoices.${key}`) }))}
          rows={result.rows.map((i) => ({
            id: i.id,
            cells: [
              <>
                <Link href={`${base}/${i.id}`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi><Match text={i.number} q={filters.q} /></bdi></Link>
                <span className="block text-muted"><bdi><Match text={name(i.clinicId)} q={filters.q} /></bdi></span>
              </>,
              <><bdi className="font-semibold tabular-nums">{f.money(i.totalCents, i.currency)}</bdi><span className="block text-muted"><TaxText invoice={i} f={f} /></span></>,
              <><span className="block">{t("invoices.issued", { at: f.near(i.issuedAt, state.overview.source.asOf) })}</span><span className="block text-muted">{t("invoices.due", { at: f.near(i.dueAt, state.overview.source.asOf) })}</span></>,
              <>
                <InvoiceBadge value={i.status} />
                {i.refunds.length > 0 && <span className="mt-0.5 block text-muted">{t("invoices.refunded", { v: `⁨${f.money(i.refunds.reduce((n, r) => n + r.amountCents, 0), i.currency)}⁩` })}</span>}
              </>,
              <span key="r" className="break-all @min-[52rem]:break-normal @min-[52rem]:whitespace-nowrap">{i.reference ? <bdi><Match text={i.reference} q={filters.q} /></bdi> : t("invoices.noRef")}</span>,
              i.fileUrl ? <a href={i.fileUrl} className={cn("text-primary", textLink)}>{t("invoices.openFile")}</a> : <span className="text-muted">{t("invoices.noFile")}</span>,
            ],
          }))}
        />
        <Pager page={result.page} pages={result.pages} number={f.number} to={(page) => buildHref(base, filters, { page })} />
      </Results>
    </div>
  );
}

export function InvoicePage({ state, invoice: i }: { state: State; invoice: Invoice }) {
  const t = useTranslations("billing");
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const name = clinicNames(state)(i.clinicId);
  const log = [...i.events].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="@container">
      <Breadcrumbs label={t("crumbs")} parent={{ href: base, text: t("nav.invoices") }} current={i.number} />
      <header className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold break-words">{t("invoices.title", { number: `⁨${i.number}⁩` })}</h1>
          <p className="mt-2"><InvoiceBadge value={i.status} /></p>
        </div>
        {i.subscriptionId && <Link href={`/owner/subscriptions/${i.subscriptionId}`} className={button("quiet", "w-full sm:w-auto")}>{t("invoices.subscription")}</Link>}
      </header>
      <div className="mt-5 grid gap-4">
        {i.status === "awaiting" && <p className="rounded-xl border border-dashed border-field px-4 py-3"><strong className="font-medium">{t("payments.waiting")}.</strong> {t("payments.waitingBody")}</p>}
        <Panel id="invoice" title={t("invoices.details")}>
          <div className="grid gap-x-12 gap-y-6 @min-[52rem]:grid-cols-[minmax(0,1fr)_20rem]">
            <Facts items={[
              [t("invoices.customer"), <Link key="c" href={`/owner/clinics/${i.clinicId}`} className={cn("inline-flex min-h-6 items-center font-medium", textLink)}><bdi>{name}</bdi></Link>],
              [t("invoices.reference"), i.reference ? <bdi key="r">{i.reference}</bdi> : t("invoices.noRef")],
              [t("invoices.issuedAt"), f.fullDay(i.issuedAt)],
              [t("invoices.dueAt"), f.fullDay(i.dueAt)],
              [t("invoices.treatment"), t(`tax.${i.tax.treatment}`, { rate: f.number(i.tax.rate ?? 0) })],
              [t("invoices.fileLabel"), i.fileUrl ? <a key="f" href={i.fileUrl} className={cn("text-primary", textLink)}>{t("invoices.openFile")}</a> : <span key="f" className="text-muted">{t("invoices.noFileLong")}</span>],
            ]} />
            <dl className="self-start rounded-xl bg-ground p-4 tabular-nums">
              <div className="flex justify-between gap-4 py-1"><dt className="text-muted">{t("invoices.net")}</dt><dd><bdi>{f.cents(i.tax.netCents, i.currency)}</bdi></dd></div>
              <div className="flex justify-between gap-4 py-1"><dt className="text-muted">{t("invoices.tax")}</dt><dd>{i.tax.taxCents === null ? t("tax.undetermined") : <bdi>{f.cents(i.tax.taxCents, i.currency)}</bdi>}</dd></div>
              <div className="mt-1 flex justify-between gap-4 border-t border-line pt-2 text-lg font-semibold"><dt>{t("invoices.total")}</dt><dd><bdi>{f.cents(i.totalCents, i.currency)}</bdi></dd></div>
            </dl>
          </div>
          <p className="mt-5 max-w-[70ch] text-sm text-muted">{t("invoices.taxNote")}</p>
        </Panel>
        <Panel id="attempts" title={t("invoices.payments")}>
          {i.payments.length === 0 ? <Empty>{t("payments.none")}</Empty> : <ol>{i.payments.map((p) => <AttemptRow key={p.id} payment={p} f={f} />)}</ol>}
        </Panel>
        <div className="grid gap-4 @min-[52rem]:grid-cols-2">
          <Panel id="refunds" title={t("invoices.refunds")}>
            {i.refunds.length === 0 ? <Empty>{t("invoices.noRefunds")}</Empty> : (
              <ul>{i.refunds.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-x-5 py-1">
                  <span className="min-w-0"><bdi className="font-semibold tabular-nums">{f.money(r.amountCents, r.currency)}</bdi><span className="block text-sm break-all text-muted"><bdi>{r.reference}</bdi></span></span>
                  <time dateTime={r.at} className="text-sm text-muted">{f.stamp(r.at)}</time>
                </li>
              ))}</ul>
            )}
          </Panel>
          <Panel id="log" title={t("invoices.log")}>
            <ol>{log.map((e, n) => (
              <li key={n} className="flex flex-wrap justify-between gap-x-5 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
                <span className="min-w-0">{t(`event.${e.kind}`)}</span>
                <time dateTime={e.at} className="text-sm text-muted">{f.stamp(e.at)}</time>
              </li>
            ))}</ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}
