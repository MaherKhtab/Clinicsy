import { BellRing, ExternalLink, Plus } from "lucide-react";
import Link from "next/link";
import { button } from "@/components/ui/button";
import { RiseTitle, Segmented } from "@/components/ui/fernly";
import { RANGES } from "@/modules/dashboard/compute";
import { dashHref, type DashQuery, type T } from "./format";

type Props = {
  t: T; base: string; q: DashQuery; hour: number; firstName: string; clinicName: string; today: string;
  siteHref: string; newHref: string | null; alerts: number | null;
};

/** Blueprint 3.1 §1: clinic, greeting, period, new appointment, alerts, public site. */
export function DashHeader({ t, base, q, hour, firstName, clinicName, today, siteHref, newHref, alerts }: Props) {
  const greeting = hour < 12 ? "dash.greeting.morning" : hour < 18 ? "dash.greeting.day" : "dash.greeting.evening";
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <RiseTitle text={t(greeting, { name: firstName })} />
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted">
          <bdi className="font-medium text-ink">{clinicName}</bdi>
          <span>{today}</span>
          <a href={siteHref} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-primary underline-offset-4 hover:underline">
            {t("dash.site")}<ExternalLink aria-hidden className="size-4" />
          </a>
          {alerts ? (
            <Link href="#alerts" className="inline-flex items-center gap-1.5 rounded-full bg-warn px-3 py-1 text-sm font-medium text-warn-ink transition-opacity hover:opacity-85">
              <BellRing aria-hidden className="size-4" />{t("dash.alertsCount", { n: alerts })}
            </Link>
          ) : null}
        </p>
      </div>
      <div className="flex w-full flex-wrap gap-3 @min-[40rem]:w-auto @min-[40rem]:flex-nowrap">
        <Segmented
          label={t("dash.range.label")}
          className="flex-1 basis-64"
          options={RANGES.map((r) => ({ href: dashHref(base, q, { range: r }), text: t(`dash.range.${r}`), on: r === q.range }))}
        />
        {newHref && (
          <Link href={newHref} className={button("primary", "min-h-13 flex-1 rounded-full px-6 whitespace-nowrap")}>
            <Plus aria-hidden className="size-5" />{t("dash.new")}
          </Link>
        )}
      </div>
    </header>
  );
}
