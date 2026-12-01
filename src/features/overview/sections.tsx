import { Activity, CircleX, Globe, RefreshCw, TriangleAlert, UserPlus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Empty, Panel } from "@/components/ui/panel";
import { fills, Status, Swatch, type Tone } from "@/components/ui/status";
import { subscriptionTone } from "@/features/clinics/badges";
import { cn } from "@/lib/utils";
import type { OverviewData } from "./contract";
import type { Format } from "./format";
import { GrowthChart } from "./growth-chart";
import type { Overview } from "./metrics";

type Props = { o: Overview; f: Format; className?: string };
type Named = Props & { clinicName: (id: string) => string };
const textLink = "underline-offset-4 hover:underline";

export function ClinicsPanel({ o: { clinics: c }, f, className }: Props) {
  const t = useTranslations("overview.clinics");
  const parts = [
    { key: "active", status: "active", value: c.active, fill: "solid" },
    { key: "trial", status: "trialing", value: c.trial, fill: "hatch" },
    { key: "late", status: "past_due", value: c.late, fill: "danger" },
  ] as const;
  return (
    <Panel id="clinics" title={t("title")} className={className} aside={c.ended > 0 && (
      <span className="flex items-center gap-2 text-muted"><Swatch kind="off" />{t("ended", { v: f.number(c.ended) })}</span>
    )}>
      {c.total === 0 ? <Empty>{t("empty")}</Empty> : (
        <>
          <div aria-hidden className="flex h-9 gap-0.5 overflow-hidden rounded-lg">
            {[...parts, { key: "ended", value: c.ended, fill: "off" } as const].map((p) => p.value > 0 && (
              <span key={p.key} className={cn("min-w-1", fills[p.fill])} style={{ flexGrow: p.value, flexBasis: 0 }} />
            ))}
          </div>
          <ul className="-mx-3 -mb-2.5 mt-3 grid grid-cols-2 gap-1 @3xl:grid-cols-4">
            <Indicator href="/owner/clinics" label={t("total")} value={f.number(c.total)} />
            {parts.map((p) => (
              <Indicator key={p.key} href={`/owner/clinics?subscription=${p.status}`} label={t(p.key)} hint={t(`${p.key}Hint`)} value={f.number(p.value)} fill={p.fill} />
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function Indicator({ href, label, hint, value, fill }: { href: string; label: string; hint?: string; value: string; fill?: keyof typeof fills }) {
  return (
    <li>
      <Link href={href} className="block h-full rounded-xl px-3 py-2.5 transition-colors hover:bg-sky/50 active:bg-sky">
        <span className="flex items-center gap-2">{fill && <Swatch kind={fill} />}{label}</span>
        <span className="mt-1 block text-2xl leading-tight font-semibold tabular-nums">{value}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </Link>
    </li>
  );
}

export function RevenuePanel({ o: { revenue: r, asOf, from }, f, className }: Props) {
  const t = useTranslations("overview");
  const rows = [
    { key: "mrr", money: r.mrr, basis: t("revenue.now", { at: f.fullDay(asOf) }), size: "text-2xl" },
    { key: "arr", money: r.arr, basis: t("revenue.arrBasis"), size: "text-xl" },
    { key: "refunded", money: r.refunded, basis: t("source.period", { from: f.fullDay(from), to: f.fullDay(asOf) }), size: "text-xl" },
  ] as const;
  return (
    <Panel id="revenue" title={t("revenue.title")} className={className}>
      <dl className="grid gap-5">
        {rows.map(({ key, money, basis, size }) => (
          <div key={key}>
            <dt>{t(`revenue.${key}`)}</dt>
            <dd>
              {f.sums(money).map((v) => <span key={v} className={cn("block leading-snug font-semibold tabular-nums", size)}><bdi>{v}</bdi></span>)}
              <span className="block text-sm text-muted">{basis}</span>
              {key === "mrr" && r.unconfirmed.size > 0 && (
                <span className="mt-1 flex items-baseline gap-2 text-sm text-muted">
                  <Swatch kind="danger" />{t("revenue.unconfirmed", { v: f.sums(r.unconfirmed).join(" + ") })}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

export function GrowthPanel({ o, f, range, className }: Props & { range: string }) {
  const t = useTranslations("overview.growth");
  const n = o.growthChange;
  const hasData = o.growth.some((g) => g.paid + g.trial > 0);
  return (
    <Panel id="growth" title={t("title")} className={className}>
      {!hasData ? <Empty>{t("empty")}</Empty> : (
        <>
          <p className="mb-4 text-muted">{n > 0 ? t("up", { v: f.number(n) }) : n < 0 ? t("down", { v: f.number(-n) }) : t("flat")}</p>
          <GrowthChart
            key={range}
            bars={o.growth.map((g) => ({ label: range === "12m" ? f.month(g.at) : f.day(g.at), full: f.fullDay(g.at), paid: g.paid, trial: g.trial }))}
          />
        </>
      )}
    </Panel>
  );
}

export function PlansPanel({ o: { plans }, f, className }: Props) {
  const t = useTranslations("overview.plans");
  const max = Math.max(...plans.map((p) => p.total));
  return (
    <Panel id="plans" title={t("title")} className={className}>
      {max <= 0 || !plans.length ? <Empty>{t("empty")}</Empty> : (
        <ul className="grid gap-5">
          {plans.map((p) => (
            <li key={p.id}>
              <div className="flex justify-between gap-3"><bdi>{p.name}</bdi><span className="font-semibold tabular-nums">{f.number(p.total)}</span></div>
              <div aria-hidden className="mt-1.5 flex h-4 gap-0.5 overflow-hidden rounded-sm" style={{ width: `${(p.total / max) * 100}%` }}>
                {p.paid > 0 && <span className="bg-chart" style={{ flex: p.paid }} />}
                {p.trial > 0 && <span className="hatch" style={{ flex: p.trial }} />}
              </div>
              <p className="mt-1 text-sm text-muted">{t("detail", { paid: f.number(p.paid), trial: f.number(p.trial) })}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const eventIcons = { signup: UserPlus, publish: Globe, renewal: RefreshCw, cancel: CircleX };

export function ActivityPanel({ o: { activity, from, asOf }, f, clinicName, className }: Named) {
  const t = useTranslations("overview");
  return (
    <Panel id="activity" title={t("activity.title")} className={className} aside={
      <span className="text-sm text-muted">{t("source.period", { from: f.fullDay(from), to: f.fullDay(asOf) })}</span>
    }>
      {activity.latest.length === 0 ? <Empty>{t("activity.empty")}</Empty> : (
        <div className="grid gap-x-10 gap-y-5 @3xl:grid-cols-[15rem_1fr]">
          <dl className="grid content-start gap-y-1">
            {(Object.keys(eventIcons) as (keyof typeof eventIcons)[]).map((k) => {
              const Icon = eventIcons[k];
              return (
                <div key={k} className="flex items-center gap-3 py-1.5">
                  <Icon aria-hidden className="size-5 text-primary" strokeWidth={1.75} />
                  <dt>{t(`activity.${k}`)}</dt>
                  <dd className="ms-auto font-semibold tabular-nums">{f.number(activity.counts[k])}</dd>
                </div>
              );
            })}
          </dl>
          <ol className="grid content-start gap-x-8 @5xl:grid-cols-2">
            {activity.latest.map((e) => (
              <li key={e.id} className="border-b border-line/50 py-2">
                <Link href={`/owner/clinics/${e.clinicId}`} className={cn("inline-block font-medium", textLink)}><bdi>{clinicName(e.clinicId)}</bdi></Link>
                <span className="flex flex-wrap justify-between gap-x-4 text-sm text-muted">
                  {t(`activity.${e.kind}Event`)}<time dateTime={e.at}>{f.day(e.at)}</time>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Panel>
  );
}

export function LatestPanel({ o: { latestClinics, plans }, f, className }: Props) {
  const t = useTranslations("overview");
  return (
    <Panel id="latest" title={t("latest.title")} className={className} aside={
      <Link href="/owner/clinics" className={cn("-my-2.5 inline-flex min-h-11 items-center text-primary", textLink)}>{t("latest.all")}</Link>
    }>
      {latestClinics.length === 0 ? <Empty>{t("latest.empty")}</Empty> : (
        <table className="block w-full text-start @3xl:table">
          <thead className="sr-only text-sm text-muted @3xl:not-sr-only @3xl:table-header-group">
            <tr>{(["name", "plan", "status", "created"] as const).map((k) => <th key={k} scope="col" className="pb-2 text-start font-normal">{t(`latest.${k}`)}</th>)}</tr>
          </thead>
          <tbody className="block @3xl:table-row-group">
            {latestClinics.map((c) => {
              const status = c.subscription?.status ?? "none";
              return (
                <tr key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/50 py-3 @3xl:table-row">
                  <th scope="row" className="w-full text-start font-normal @3xl:w-auto @3xl:py-2.5 @3xl:pe-4">
                    <Link href={`/owner/clinics/${c.id}`} className={cn("font-medium", textLink)}><bdi>{c.name}</bdi></Link>
                    <span className="block text-sm text-muted"><bdi>{c.city}</bdi></span>
                  </th>
                  <td className="@3xl:pe-4"><bdi>{plans.find((p) => p.id === c.subscription?.planId)?.name}</bdi></td>
                  <td className="@3xl:pe-4"><Status tone={subscriptionTone[status]}>{t(`status.${status}`)}</Status></td>
                  <td className="ms-auto whitespace-nowrap text-muted"><time dateTime={c.createdAt}>{f.day(c.createdAt)}</time></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

export function InvoicesPanel({ o: { invoices }, f, clinicName, className }: Named) {
  const t = useTranslations("overview.invoices");
  return (
    <Panel id="invoices" title={t("title")} className={className}>
      {invoices.length === 0 ? <Empty>{t("empty")}</Empty> : (
        <ul>
          {invoices.map((inv) => (
            <li key={inv.id} className="border-t border-line/50 first:border-0">
              <Link
                href={`/owner/invoices/${inv.id}`}
                aria-label={`${t("review", { number: inv.number })}, ${clinicName(inv.clinicId)}, ${f.money(inv.amountCents, inv.currency)}, ${t(inv.issue)}`}
                className="-mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-xl sm:grid-cols-[minmax(0,1fr)_11rem_4.5rem] px-3 py-3 transition-colors hover:bg-sky/50 active:bg-sky"
              >
                <span className="min-w-0">
                  <span className="block font-medium"><bdi>{clinicName(inv.clinicId)}</bdi></span>
                  <span className="block text-sm text-muted"><bdi>{inv.number}</bdi></span>
                </span>
                <span className="order-last col-span-2 sm:order-none sm:col-span-1">
                  <Status tone="bad">{t(inv.issue)}</Status>
                  <span className="mt-0.5 block text-sm text-muted">{t("due", { at: f.day(inv.dueAt) })}</span>
                </span>
                <bdi className="text-end font-semibold tabular-nums">{f.money(inv.amountCents, inv.currency)}</bdi>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function AlertsPanel({ alerts, f, className }: { alerts: OverviewData["alerts"]; f: Format; className?: string }) {
  const t = useTranslations("overview.alerts");
  return (
    <Panel id="alerts" title={t("title")} className={className}>
      {alerts.length === 0 ? <Empty>{t("empty")}</Empty> : (
        <ul className="grid gap-2">
          {alerts.map((a) => {
            const Icon = a.kind === "jobs_failed" ? TriangleAlert : Activity;
            return (
              <li key={a.id}>
                <Link href="/owner/security/alerts" className="flex gap-3 rounded-xl bg-warn px-4 py-3 text-warn-ink transition-opacity hover:opacity-85">
                  <Icon aria-hidden className="mt-1 size-5 shrink-0" strokeWidth={1.75} />
                  <span>
                    <span className="block font-medium">
                      {a.kind === "jobs_failed" ? t("jobs_failed", { v: f.number(a.count) }) : t("error_rate", { v: f.number(a.percent) })}
                    </span>
                    {a.kind === "error_rate" && <span className="block text-sm">{t("usual", { v: f.number(a.usualPercent) })}</span>}
                    <span className="block text-sm">{t("since", { at: f.stamp(a.since) })}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
