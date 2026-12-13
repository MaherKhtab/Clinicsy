import { CreditCard, Info } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { button } from "@/components/ui/button";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listServices } from "@/modules/services/service";
import { getBillingOverview } from "@/modules/billing/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { FIN_PERIODS, finPeriod, moneyFormat, pickView, revenueOf } from "@/features/clinic-manage/compute";
import { Figures, MgHeader, Panel, Pill, Ranked, Tabs } from "@/features/clinic-manage/ui";

type Search = Record<string, string | string[] | undefined>;

/**
 * Finance: revenue estimated from the clinic's own appointments × the services' current prices (no payments are
 * recorded yet), with what no-shows and cancellations cost, and the clinic's Clinicsy subscription in short.
 */
export default async function FinancePage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ ctx, t, base }, sp, tm, locale] = await Promise.all([pageContext(params), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "billing.manage") || !can(ctx, "appointments.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const money = moneyFormat(locale, ctx.clinic.currency);
  const now = new Date();
  const today = localDate(now, tz);
  const period = pickView(sp, FIN_PERIODS, "month", "p");
  const [from, to] = finPeriod(period, today);
  const [appts, services, billing] = await Promise.all([
    listAppointments(ctx, { from: zonedToUtc(from, "00:00", tz), to: zonedToUtc(to, "00:00", tz) }),
    listServices(ctx), getBillingOverview(ctx),
  ]);
  const r = revenueOf(appts, new Map(services.map((s) => [s.id, s.priceCents])), now, tz);
  const share = (c: number) => tm("fin.share", { p: f.pct(r.earned ? c / r.earned : 0) });
  const rows = (list: typeof r.byService) => list.map((x) => ({ key: x.key, name: x.name, value: x.cents, text: money(x.cents), sub: `${share(x.cents)} · ${tm("fin.lostHint", { n: f.n(x.n) })}` }));

  // Bars per day; a whole year is shown per month instead. Days after today stay empty.
  const byMonth = period === "year";
  const buckets: { key: string; label: string; cents: number }[] = [];
  if (byMonth) {
    const m = new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { month: "short", timeZone: "UTC" });
    for (let i = 0; i < 12; i++) {
      const key = `${from.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`;
      const cents = [...r.daily].filter(([d]) => d.startsWith(key)).reduce((s, [, c]) => s + c, 0);
      buckets.push({ key, label: m.format(new Date(Date.UTC(Number(from.slice(0, 4)), i, 15))), cents });
    }
  } else {
    for (let d = from; d < to; d = addDaysISO(d, 1)) buckets.push({ key: d, label: f.day(zonedToUtc(d, "12:00", tz), now), cents: r.daily.get(d) ?? 0 });
  }
  const max = Math.max(1, ...buckets.map((b) => b.cents));
  const ent = billing.entitlements;

  return (
    <div className="@container text-ink" data-testid="mg-finance">
      <MgHeader title={tm("fin.title")} lead={tm("fin.lead")} links={[{ href: `${base}/billing`, text: tm("fin.nav.subscription"), icon: CreditCard }]} />
      <div className="mt-6">
        <Tabs label={tm("fin.period.label")} items={FIN_PERIODS.map((p) => ({ href: p === "month" ? `${base}/finance` : `${base}/finance?p=${p}`, text: tm(`fin.period.${p}`), on: period === p }))} />
      </div>

      <Figures onPage className="mt-4 @min-[36rem]:grid-cols-2 @min-[60rem]:grid-cols-4" items={[
        { label: tm("fin.earned"), value: money(r.earned), tone: "text-primary", hint: tm("fin.earnedHint", { n: f.n(r.completed) }) },
        { label: tm("fin.expected"), value: money(r.expected), hint: tm("fin.expectedHint", { n: f.n(r.expectedN) }) },
        { label: tm("fin.lostNoShow"), value: money(r.noShow), tone: r.noShow ? "text-warn-ink" : undefined, hint: tm("fin.lostHint", { n: f.n(r.noShowN) }) },
        { label: tm("fin.lostCancel"), value: money(r.cancel), hint: tm("fin.lostHint", { n: f.n(r.cancelN) }) },
      ]} />
      {r.unpriced > 0 && <p className="mt-3 flex items-start gap-2 rounded-2xl bg-warn px-4 py-2.5 text-sm text-warn-ink"><Info aria-hidden className="mt-0.5 size-4 shrink-0" />{tm("fin.unpriced", { n: f.n(r.unpriced) })} <Link href={`${base}/services/prices`} className="underline underline-offset-4">{tm("sv.prices.title")}</Link></p>}

      <Panel id="daily" title={tm("fin.daily")} className="mt-4" aside={<span className="text-sm text-muted">{tm("fin.dailyHint")}</span>}>
        {r.earned === 0 ? <p className="text-muted">{tm("fin.empty")}</p> : (
          <>
            <p className="mb-2 text-sm text-muted tabular-nums">{money(max)}</p>
            <ol aria-label={tm("fin.daily")} className="flex h-40 items-end gap-0.5 border-b border-line">
              {buckets.map((b) => (
                <li key={b.key} className="group relative flex h-full min-w-0 flex-1 items-end">
                  <span className="sr-only">{b.label}: {money(b.cents)}</span>
                  <span aria-hidden className={cn("block w-full rounded-t-[4px] bg-chart transition-opacity group-hover:opacity-80", b.cents === 0 && "bg-transparent")} style={{ height: `${(b.cents / max) * 100}%` }} />
                  <span aria-hidden className="pointer-events-none absolute bottom-full start-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-ink px-2 py-1 text-xs whitespace-nowrap text-paper group-hover:block rtl:translate-x-1/2">{b.label} · {money(b.cents)}</span>
                </li>
              ))}
            </ol>
            <p aria-hidden className="mt-1.5 flex justify-between text-xs text-muted"><span>{buckets[0]?.label}</span><span>{buckets.at(-1)?.label}</span></p>
          </>
        )}
      </Panel>

      <div className="mt-4 grid items-start gap-4 @min-[60rem]:grid-cols-3">
        <Panel id="by-service" title={tm("fin.byService")}><Ranked rows={rows(r.byService)} empty={tm("fin.empty")} /></Panel>
        <Panel id="by-doctor" title={tm("fin.byDoctor")}><Ranked rows={rows(r.byDoctor)} empty={tm("fin.empty")} /></Panel>
        <Panel id="by-branch" title={tm("fin.byBranch")}><Ranked rows={rows(r.byBranch)} empty={tm("fin.empty")} /></Panel>
      </div>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted"><Info aria-hidden className="mt-0.5 size-4 shrink-0" />{tm("fin.note")}</p>

      <Panel id="subscription" title={tm("fin.sub.title")} className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <dl className="flex flex-wrap gap-x-8 gap-y-2">
            <div><dt className="text-sm text-muted">{tm("fin.sub.plan")}</dt><dd className="text-lg font-semibold">{ent.planName}</dd></div>
            <div><dt className="text-sm text-muted">{tm("fin.sub.status")}</dt><dd className="mt-1"><Pill tone={ent.usable ? "good" : "warn"}>{t(ent.status === "trialing" ? "cs.plan.status.trialing" : ent.usable ? "cs.plan.status.active" : "cs.plan.status.inactive")}</Pill></dd></div>
          </dl>
          <Link href={`${base}/billing`} className={button("quiet", "rounded-full")}><CreditCard aria-hidden className="size-5" strokeWidth={1.75} />{tm("fin.sub.manage")}</Link>
        </div>
      </Panel>
    </div>
  );
}
