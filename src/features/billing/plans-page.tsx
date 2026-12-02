import { Check, Minus } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, type ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { Status } from "@/components/ui/status";
import type { State } from "@/features/clinics/contract";
import { createFormat } from "@/features/overview/format";
import { cn } from "@/lib/utils";
import type { PlanSpec } from "./plans";
import { BillingHead, textLink } from "./shared";

export function PlansPage({ state }: { state: State }) {
  const t = useTranslations("billing.plans");
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const { plans } = state;
  const clinics = (id: string) => state.overview.subscriptions.filter((s) => s.planId === id && s.status !== "canceled").length;
  const flag = (on: boolean) => (
    <span className="inline-flex items-center gap-2">
      {on ? <Check aria-hidden className="size-5 text-primary" /> : <Minus aria-hidden className="size-5 text-muted" />}
      <span className={on ? undefined : "text-muted"}>{t(on ? "yes" : "no")}</span>
    </span>
  );
  const groups: [string, [string, (p: PlanSpec) => ReactNode][]][] = [
    ["price", [
      ["monthly", (p) => <bdi className="text-lg font-semibold tabular-nums">{f.money(p.monthlyCents, p.currency)}</bdi>],
      ["yearly", (p) => <bdi className="tabular-nums">{f.money(p.yearlyCents, p.currency)}</bdi>],
    ]],
    ["limits", [
      ["staff", (p) => f.number(p.staff)],
      ["branches", (p) => f.number(p.branches)],
      ["doctors", (p) => f.number(p.doctors)],
      ["storage", (p) => <bdi dir="ltr">{f.number(p.storageMb / 1024)} GB</bdi>],
    ]],
    ["booking", [["online", (p) => flag(p.booking)], ["reminders", (p) => flag(p.reminders)]]],
    ["website", [["languages", (p) => f.number(p.languages)], ["domains", (p) => (p.domains ? f.number(p.domains) : flag(false))]]],
    ["team", [["roles", (p) => flag(p.customRoles)], ["support", (p) => t(p.support)]]],
    ["sale", [
      ["status", (p) => <Status tone={p.status === "selling" ? "good" : "off"}>{t(p.status)}</Status>],
      ["version", (p) => f.number(p.versions[0].version)],
      ["updated", (p) => <time dateTime={p.versions[0].at}>{f.fullDay(p.versions[0].at)}</time>],
      ["clinics", (p) => (clinics(p.id) ? <Link href={`/owner/clinics?plan=${p.id}`} className={cn("inline-flex min-h-11 min-w-11 items-center text-primary @min-[52rem]:-my-2.5", textLink)}>{f.number(clinics(p.id))}</Link> : f.number(0))],
    ]],
  ];
  const change = { created: "created", limits: "limitsChanged", stopped: "stoppedChange" } as const;
  const history = plans.flatMap((p) => p.versions.map((v) => ({ ...v, plan: p.name, id: `${p.id}-${v.version}` }))).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="@container">
      <BillingHead current="plans" demo={state.overview.source.kind === "demo"} />
      <Panel id="compare" title={t("compare")} className="mt-4">
        <table className="hidden w-full table-fixed @min-[52rem]:table">
          <thead>
            <tr className="align-top">
              <th scope="col" className="w-[24%]"><span className="sr-only">{t("feature")}</span></th>
              {plans.map((p) => (
                <th key={p.id} scope="col" className={cn("px-3 pb-4 text-start", p.status === "stopped" && "text-muted")}>
                  <span className="block text-lg font-semibold"><bdi>{p.name}</bdi></span>
                  <span className="mt-0.5 block text-sm font-normal text-muted">{t(`about.${p.id}`)}</span>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map(([group, rows]) => (
            <tbody key={group}>
              <tr><th scope="rowgroup" colSpan={plans.length + 1} className="rounded-lg bg-ground px-3 py-2 text-start font-medium">{t(group)}</th></tr>
              {rows.map(([key, show], i) => (
                <tr key={key} className={cn(i > 0 && "border-t border-line/50")}>
                  <th scope="row" className="px-3 py-2.5 text-start font-normal text-muted">{t(key)}</th>
                  {plans.map((p) => <td key={p.id} className="px-3 py-2.5">{show(p)}</td>)}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        <div className="grid gap-10 @min-[52rem]:hidden">
          {plans.map((p) => (
            <section key={p.id} aria-label={p.name}>
              <h3 className="text-lg font-semibold"><bdi>{p.name}</bdi></h3>
              <p className="text-sm text-muted">{t(`about.${p.id}`)}</p>
              <dl className="mt-3">
                {groups.map(([group, rows]) => (
                  <Fragment key={group}>
                    {rows.map(([key, show]) => (
                      <div key={key} className="flex min-h-11 items-center justify-between gap-4 border-t border-line/50 py-1.5"><dt className="text-muted">{t(key)}</dt><dd className="text-end">{show(p)}</dd></div>
                    ))}
                  </Fragment>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </Panel>
      <Panel id="versions" title={t("history")} className="mt-4">
        <ol>
          {history.map((v) => (
            <li key={v.id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
              <span><bdi className="font-medium">{v.plan}</bdi> <span className="text-muted">{t("v", { v: f.number(v.version) })}</span><span className="block">{t(change[v.change])}</span></span>
              <time dateTime={v.at} className="text-sm text-muted">{f.fullDay(v.at)}</time>
            </li>
          ))}
        </ol>
      </Panel>
      <p className="mt-5 max-w-[70ch] text-sm text-muted">{t("note")}</p>
    </div>
  );
}
