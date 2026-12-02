import { useLocale, useTranslations } from "next-intl";
import type { OverviewData, Range } from "./contract";
import { createFormat } from "./format";
import { computeOverview } from "./metrics";
import { QuickActions } from "./quick-actions";
import { RangePicker } from "./range-picker";
import { ActivityPanel, AlertsPanel, ClinicsPanel, GrowthPanel, InvoicesPanel, LatestPanel, PlansPanel, RevenuePanel } from "./sections";

export function OverviewPage({ data, range }: { data: OverviewData; range: Range }) {
  const t = useTranslations();
  const f = createFormat(useLocale(), data.source.timeZone);
  const o = computeOverview(data, range);
  const clinics = new Map(data.clinics.map((c) => [c.id, c]));
  const plans = new Map(data.plans.map((p) => [p.id, p.name]));
  const clinicName = (id: string) => clinics.get(id)?.name ?? id;
  const shared = { o, f };

  return (
    <div className="@container">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{t("nav.overview.label")}</h1>
          <p className="mt-1 text-muted">
            {data.source.kind === "demo" && <strong className="me-2 rounded-md bg-warn px-2 py-0.5 font-medium text-warn-ink">{t("overview.source.demo")}</strong>}
            {t("overview.source.asOf", { at: f.stamp(o.asOf) })}
          </p>
        </div>
        <RangePicker value={range} />
      </header>

      <div className="mt-5">
        <QuickActions
          items={{
            clinic: data.clinics.map((c) => ({ href: `/owner/clinics/${c.id}`, title: c.name, detail: c.city })),
            subscription: data.subscriptions.map((s) => ({
              href: `/owner/subscriptions/${s.id}`,
              title: clinicName(s.clinicId),
              detail: `${plans.get(s.planId) ?? s.planId}, ${t(`overview.status.${s.status}`)}`,
            })),
            ticket: data.tickets.map((k) => ({ href: `/owner/support/${k.id}`, title: k.subject, detail: clinicName(k.clinicId) })),
          }}
        />
      </div>

      <div className="mt-6 grid gap-4 @min-[52rem]:grid-cols-12">
        <ClinicsPanel {...shared} className="@min-[52rem]:col-span-12" />
        <InvoicesPanel {...shared} clinicName={clinicName} className="@min-[52rem]:col-span-7" />
        <AlertsPanel alerts={data.alerts} f={f} className="@min-[52rem]:col-span-5" />
        <GrowthPanel {...shared} range={range} className="@min-[52rem]:col-span-8" />
        <RevenuePanel {...shared} className="@min-[52rem]:col-span-4" />
        <LatestPanel {...shared} className="@min-[52rem]:col-span-8" />
        <PlansPanel {...shared} className="@min-[52rem]:col-span-4" />
        <ActivityPanel {...shared} clinicName={clinicName} className="@min-[52rem]:col-span-12" />
      </div>
    </div>
  );
}
