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
import { SubscriptionBadge } from "@/features/clinics/badges";
import { subscriptionStatuses, type State } from "@/features/clinics/contract";
import { createFormat, type Format } from "@/features/overview/format";
import { buildHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { buildBilling, subscriptionPayments, type Subscription } from "./model";
import { querySubscriptions, type subscriptionFilters } from "./query";
import { AttemptRow, BillingHead, InvoiceBadge, PayBadge, Results, textLink } from "./shared";

const base = "/owner/subscriptions";

function usePeriodEnd(f: Format, asOf: string) {
  const t = useTranslations("billing.subscriptions");
  return (s: Subscription) => t(s.ended ? "ended" : s.payment === "late" ? "late" : "until", { at: f.near(s.endsAt, asOf) });
}

export function SubscriptionsPage({ state, filters }: { state: State; filters: z.infer<typeof subscriptionFilters> }) {
  const t = useTranslations();
  const b = useTranslations("billing");
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const end = usePeriodEnd(f, state.overview.source.asOf);
  const result = querySubscriptions(buildBilling(state), filters);
  const { asOf } = state.overview.source;
  const any = b("filters.any");
  const columns = (["clinic", "plan", "period", "trial", "payment", "cancel", "history"] as const).map((key) => ({ key, label: b(`subscriptions.${key}`) }));

  return (
    <div className="@container">
      <BillingHead current="subscriptions" demo={state.overview.source.kind === "demo"} />
      <div className="mt-4">
        <UrlFilters
          base={base}
          values={filters}
          label={b("filters.label")}
          search={b("search.subscriptions")}
          controls={[
            { type: "select", name: "status", label: b("filters.status"), any, options: subscriptionStatuses.map((s) => [s, t(`overview.status.${s}`)]) },
            { type: "select", name: "payment", label: b("filters.payment"), any, options: subscriptionPayments.map((s) => [s, b(`payment.${s}`)]) },
            { type: "select", name: "plan", label: b("filters.plan"), any, options: state.overview.plans.map((p) => [p.id, p.name]) },
            { type: "select", name: "interval", label: b("filters.interval"), any, options: (["month", "year"] as const).map((i) => [i, b(`interval.${i}`)]) },
          ]}
        />
      </div>
      <Results total={result.total} filtered={Boolean(filters.q || filters.status || filters.payment || filters.plan || filters.interval)} base={base} none={b("subscriptions.none")} f={f}>
        <DataTable
          label={b("nav.subscriptions")}
          columns={columns}
          rows={result.rows.map((s) => ({
            id: s.id,
            cells: [
              <>
                <Link href={`${base}/${s.id}`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi><Match text={s.clinicName} q={filters.q} /></bdi></Link>
                <span className="block text-muted"><bdi><Match text={s.clinicCode} q={filters.q} /></bdi></span>
              </>,
              <><bdi>{s.planName}</bdi><span className="block text-muted">{b(`interval.${s.interval}`)}</span></>,
              <><span className="block">{b("subscriptions.from", { at: f.near(s.startedAt, asOf) })}</span><span className="block text-muted">{end(s)}</span></>,
              b(s.trial.to > asOf && s.status === "trialing" ? "subscriptions.trialUntil" : "subscriptions.trialDone", { at: f.near(s.ended && s.endsAt < s.trial.to ? s.endsAt : s.trial.to, asOf) }),
              <PayBadge key="p" value={s.payment} />,
              s.ended ? b("subscriptions.canceledAt", { at: f.near(s.endsAt, asOf) }) : <span className="text-muted">{b("subscriptions.notCanceled")}</span>,
              s.planChanges.length || s.failedAttempts.length ? (
                <>
                  {s.planChanges.length > 0 && <span className="block">{b("subscriptions.changes", { v: f.number(s.planChanges.length) })}</span>}
                  {s.failedAttempts.length > 0 && <span className="block text-bad-ink">{b("subscriptions.failures", { v: f.number(s.failedAttempts.length) })}</span>}
                </>
              ) : <span className="text-muted">{b("subscriptions.clean")}</span>,
            ],
          }))}
        />
        <Pager page={result.page} pages={result.pages} number={f.number} to={(page) => buildHref(base, filters, { page })} />
      </Results>
    </div>
  );
}

export function SubscriptionPage({ state, s }: { state: State; s: Subscription }) {
  const t = useTranslations("billing");
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const shown = s.invoices.slice(0, 8);
  return (
    <div className="@container">
      <Breadcrumbs label={t("crumbs")} parent={{ href: base, text: t("nav.subscriptions") }} current={s.clinicName} />
      <header className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold break-words">{t("subscriptions.title", { name: `⁨${s.clinicName}⁩` })}</h1>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
            <div className="flex items-center gap-2"><dt className="text-muted">{t("filters.status")}</dt><dd><SubscriptionBadge value={s.status} /></dd></div>
            <div className="flex items-center gap-2"><dt className="text-muted">{t("filters.payment")}</dt><dd><PayBadge value={s.payment} /></dd></div>
          </dl>
        </div>
        <Link href={`/owner/clinics/${s.clinicId}`} className={button("quiet", "w-full sm:w-auto")}>{t("subscriptions.open")}</Link>
      </header>
      <div className="mt-5 grid gap-4">
        {s.payment === "awaiting" && <p className="max-w-none rounded-xl border border-dashed border-field px-4 py-3"><strong className="font-medium">{t("payments.waiting")}.</strong> {t("payments.waitingBody")}</p>}
        <Panel id="details" title={t("subscriptions.details")}>
          <Facts items={[
            [t("subscriptions.current"), <bdi key="p">{s.planName}</bdi>],
            [t("subscriptions.interval"), t(`interval.${s.interval}`)],
            [t("subscriptions.price"), <bdi key="m">{f.money(s.amountCents, s.currency)}</bdi>],
            [t("subscriptions.trialPeriod"), t("subscriptions.range", { from: f.fullDay(s.trial.from), to: f.fullDay(s.ended && s.endsAt < s.trial.to ? s.endsAt : s.trial.to) })],
            [t("subscriptions.start"), f.fullDay(s.startedAt)],
            [t(s.ended ? "subscriptions.endDone" : "subscriptions.end"), f.fullDay(s.endsAt)],
            [t("subscriptions.cancelState"), !s.ended ? t("subscriptions.notCanceled") : s.canceledBy ? (
              <>
                <span className="block">{t("subscriptions.canceledBy", { actor: `⁨${s.canceledBy.actor}⁩`, at: f.fullDay(s.endsAt) })}</span>
                {s.canceledBy.reason && <span className="block text-sm text-muted">{t("subscriptions.reason", { reason: `⁨${s.canceledBy.reason}⁩` })}</span>}
              </>
            ) : t("subscriptions.canceledAt", { at: f.fullDay(s.endsAt) })],
          ]} />
        </Panel>
        <div className="grid gap-4 @min-[52rem]:grid-cols-2">
          <Panel id="plan-log" title={t("subscriptions.planLog")}>
            {s.planChanges.length === 0 ? <Empty>{t("subscriptions.noChanges")}</Empty> : (
              <ol>{s.planChanges.map((c) => (
                <li key={c.at} className="flex flex-wrap justify-between gap-x-5 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
                  {t("subscriptions.planChange", { from: `⁨${c.from}⁩`, to: `⁨${c.to}⁩` })}
                  <time dateTime={c.at} className="text-sm text-muted">{f.fullDay(c.at)}</time>
                </li>
              ))}</ol>
            )}
          </Panel>
          <Panel id="attempts" title={t("subscriptions.attempts")}>
            {s.failedAttempts.length === 0 ? <Empty>{t("subscriptions.noAttempts")}</Empty> : <ol>{s.failedAttempts.map((p) => <AttemptRow key={p.id} payment={p} f={f} />)}</ol>}
          </Panel>
        </div>
        <Panel id="sub-invoices" title={t("subscriptions.invoices")}>
          {shown.length === 0 ? <Empty>{t("subscriptions.noInvoices")}</Empty> : (
            <ul>
              {shown.map((i) => (
                <li key={i.id} className="border-t border-line/50 first:border-0">
                  <Link href={`/owner/invoices/${i.id}`} className="-mx-3 flex min-h-12 flex-wrap items-center gap-x-5 gap-y-1 rounded-xl px-3 py-2.5 hover:bg-sky/50 active:bg-sky">
                    <bdi className="font-medium">{i.number}</bdi><InvoiceBadge value={i.status} /><span className="text-sm text-muted">{f.fullDay(i.issuedAt)}</span>
                    <bdi className="ms-auto font-semibold tabular-nums">{f.money(i.totalCents, i.currency)}</bdi>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {s.invoices.length > shown.length && <p className="mt-3 text-sm text-muted">{t("subscriptions.more", { shown: f.number(shown.length), total: f.number(s.invoices.length) })}</p>}
        </Panel>
      </div>
    </div>
  );
}
