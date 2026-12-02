import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { z } from "zod";
import { DataTable } from "@/components/ui/data-table";
import { Match } from "@/components/ui/match";
import { Pager } from "@/components/ui/pager";
import { Panel } from "@/components/ui/panel";
import { UrlFilters } from "@/components/ui/url-filters";
import type { State } from "@/features/clinics/contract";
import { createFormat } from "@/features/overview/format";
import { buildHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { buildBilling, paymentState, paymentStates } from "./model";
import { clinicNames, queryPayments, type paymentFilters } from "./query";
import { BillingHead, PaymentStateBadge, Results, textLink } from "./shared";

const base = "/owner/payments";

export function PaymentsPage({ state, filters }: { state: State; filters: z.infer<typeof paymentFilters> }) {
  const t = useTranslations("billing");
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const billing = buildBilling(state);
  const name = clinicNames(state);
  const number = new Map(billing.invoices.map((i) => [i.id, i.number]));
  const result = queryPayments(state, billing, filters);
  const waiting = billing.payments.filter((p) => paymentState(p) === "awaiting");
  const refunds = billing.invoices.flatMap((i) => i.refunds.map((r) => ({ ...r, invoice: i }))).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="@container">
      <BillingHead current="payments" demo={state.overview.source.kind === "demo"} />
      {waiting.length > 0 && (
        <section aria-labelledby="waiting" className="mt-4 rounded-2xl border border-dashed border-field bg-paper p-5 sm:p-6">
          <h2 id="waiting" className="text-lg font-semibold">{t("payments.waiting")}</h2>
          <p className="mt-1 max-w-[70ch] text-muted">{t("payments.waitingBody")}</p>
          <ul className="mt-3">
            {waiting.map((p) => (
              <li key={p.id}>
                <Link href={`/owner/invoices/${p.invoiceId}`} className="-mx-3 flex min-h-12 flex-wrap items-center gap-x-5 gap-y-1 rounded-xl px-3 py-2 hover:bg-sky/50 active:bg-sky">
                  <bdi className="font-medium">{name(p.clinicId)}</bdi><bdi className="text-muted">{number.get(p.invoiceId)}</bdi>
                  <span className="text-sm text-muted">{f.stamp(p.at)}</span><span>{t("payments.unchanged")}</span>
                  <bdi className="ms-auto font-semibold tabular-nums">{f.money(p.amountCents, p.currency)}</bdi>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-4">
        <UrlFilters
          base={base}
          values={filters}
          label={t("filters.label")}
          search={t("search.payments")}
          controls={[
            { type: "select", name: "state", label: t("filters.status"), any: t("filters.any"), options: paymentStates.map((s) => [s, t(`paymentState.${s}`)]) },
            { type: "date", name: "from", label: t("filters.from") },
            { type: "date", name: "to", label: t("filters.to") },
          ]}
        />
      </div>
      <Results total={result.total} filtered={Boolean(filters.q || filters.state || filters.from || filters.to)} base={base} none={t("payments.none")} f={f}>
        <DataTable
          label={t("nav.payments")}
          columns={(["attempt", "invoice", "amount", "at", "state", "proof"] as const).map((key) => ({ key, label: t(`payments.${key}`) }))}
          rows={result.rows.map((p) => ({
            id: p.id,
            cells: [
              <><span className="block break-all font-medium @min-[52rem]:break-normal @min-[52rem]:whitespace-nowrap"><bdi><Match text={p.reference} q={filters.q} /></bdi></span><span className="block text-muted"><bdi><Match text={name(p.clinicId)} q={filters.q} /></bdi></span></>,
              <Link key="i" href={`/owner/invoices/${p.invoiceId}`} className={cn("inline-block py-0.5 whitespace-nowrap text-primary", textLink)}><bdi><Match text={number.get(p.invoiceId)!} q={filters.q} /></bdi></Link>,
              <bdi key="a" className="font-semibold tabular-nums">{f.money(p.amountCents, p.currency)}</bdi>,
              <time key="t" dateTime={p.at}>{f.stamp(p.at)}</time>,
              <><PaymentStateBadge payment={p} />{p.reason && <span className="mt-0.5 block text-muted">{t(`reason.${p.reason}`)}</span>}</>,
              p.event ? <><span className="block break-all @min-[52rem]:break-normal"><bdi>{p.event.id}</bdi></span><span className="block text-muted">{t("payments.verified", { at: f.stamp(p.event.verifiedAt) })}</span></> : t("payments.noProof"),
            ],
          }))}
        />
        <Pager page={result.page} pages={result.pages} number={f.number} to={(page) => buildHref(base, filters, { page })} />
      </Results>
      {refunds.length > 0 && (
        <Panel id="refunds" title={t("payments.refunds")} className="mt-4">
          <ul>
            {refunds.map((r) => (
              <li key={r.id} className="border-t border-line/50 first:border-0">
                <Link href={`/owner/invoices/${r.invoice.id}`} className="-mx-3 flex min-h-12 flex-wrap items-center gap-x-5 gap-y-1 rounded-xl px-3 py-2.5 hover:bg-sky/50 active:bg-sky">
                  <bdi className="font-medium">{name(r.invoice.clinicId)}</bdi><bdi className="text-muted">{r.invoice.number}</bdi><span className="text-sm text-muted">{f.fullDay(r.at)}</span>
                  <bdi className="ms-auto font-semibold tabular-nums">{f.money(r.amountCents, r.currency)}</bdi>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
