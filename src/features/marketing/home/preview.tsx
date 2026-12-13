"use client";

import { CalendarCheck2, Clock, Globe, LayoutDashboard, Stethoscope, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { theSlot } from "./ui";

type Status = "confirmed" | "pending" | "completed";
const times = ["09:00", "09:30", "10:30", "11:15"];
const start: Status[] = ["completed", "confirmed", "pending", "confirmed"];
const chip: Record<Status, string> = {
  confirmed: "bg-good text-good-ink",
  pending: "bg-warn text-warn-ink",
  completed: "bg-ground text-muted",
};
const menuIcons = [CalendarCheck2, Clock, Users, Stethoscope, Globe];

/**
 * The hero's picture is the product: the clinic dashboard and a sample clinic website behind two tabs.
 * Sample data only, changed locally: picking an appointment and confirming it shows how the real calendar works.
 */
export function ProductPreview() {
  const t = useTranslations("site.preview");
  const [tab, setTab] = useState<"dashboard" | "site">("dashboard");
  const id = useId();
  const tabs = [["dashboard", LayoutDashboard], ["site", Globe]] as const;
  return (
    <div className="overflow-hidden rounded-2xl border border-field bg-paper">
      <div role="tablist" aria-label={t("tabs")} className="flex gap-1 border-b border-line px-2 sm:px-3">
        {tabs.map(([key, Icon]) => (
          <button
            key={key}
            role="tab"
            type="button"
            id={`${id}-${key}-tab`}
            aria-selected={tab === key}
            aria-controls={`${id}-panel`}
            onClick={() => setTab(key)}
            className={cn("-mb-px flex min-h-13 cursor-pointer items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-4 active:text-primary sm:px-4", tab === key ? "border-primary text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            <Icon className="size-4" aria-hidden="true" />
            {t(key)}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}-tab`} className="grid min-h-[20.5rem]">
        {tab === "dashboard" ? <Dashboard /> : <ClinicSite />}
      </div>
    </div>
  );
}

function Dashboard() {
  const t = useTranslations("site.preview");
  const s = useTranslations("site.sample");
  const [status, setStatus] = useState<Status[]>(start);
  const [picked, setPicked] = useState(2);
  const patients = s.raw("patients") as string[];
  const services = s.raw("services") as string[];
  const doctors = [s("doctor"), s("doctor2"), s("doctor"), s("doctor2")];
  const menu = t.raw("menu") as string[];
  const current = status[picked] ?? "pending";
  const next: Status | null = current === "pending" ? "confirmed" : current === "confirmed" ? "completed" : null;
  const stats = [[t("today"), times.length], [t("week"), 38], [t("free"), 9]] as const;
  return (
    <div className="grid md:grid-cols-[12rem_minmax(0,1fr)]">
      <ul className="hidden border-e border-line p-3 md:block">
        {menu.map((m, i) => {
          const Icon = menuIcons[i] ?? Clock;
          return (
            <li key={m} className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm", i === 0 ? "bg-sky font-medium text-ink" : "text-muted")}>
              <Icon className="size-4" aria-hidden="true" />{m}
            </li>
          );
        })}
      </ul>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 p-4 sm:p-5">
          <dl className="grid grid-cols-3 divide-x divide-line">
            {stats.map(([label, value]) => (
              <div key={label} className="px-3 first:ps-0 sm:px-5">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-4 grid border-t border-line">
            {times.map((time, i) => (
              <li key={time} className="border-b border-line">
                <button
                  type="button"
                  aria-pressed={picked === i}
                  onClick={() => setPicked(i)}
                  className={cn("grid w-full min-h-11 md:min-h-13 cursor-pointer grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-3 py-2 text-start text-sm transition-colors focus-visible:-outline-offset-2 active:bg-sky sm:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)_8rem]", picked === i ? "bg-sky/60" : "hover:bg-ground")}
                >
                  <span dir="ltr" className={cn("w-fit rounded-md py-1 font-medium tabular-nums", time === "10:30" && cn("-mx-2 px-2", theSlot))}>{time}</span>
                  <span className="flex min-w-0 flex-col sm:flex-row sm:gap-2"><span className="truncate">{patients[i]}</span><span className="truncate text-muted">{services[i]}</span></span>
                  <span className="hidden truncate text-muted sm:block">{doctors[i]}</span>
                  <span className={cn("justify-self-end rounded-full px-2 py-1 text-xs whitespace-nowrap", chip[status[i] ?? "pending"])}>{t(status[i] ?? "pending")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <aside aria-label={t("details")} className="border-t border-line p-5 lg:border-s lg:border-t-0">
          <p className="text-sm text-muted">{t("details")}</p>
          <p className="mt-2 text-lg font-semibold">{patients[picked]}</p>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("time")}</dt><dd dir="ltr" className="tabular-nums">{times[picked]}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("service")}</dt><dd>{services[picked]}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("doctor")}</dt><dd className="text-end">{doctors[picked]}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("status")}</dt><dd aria-live="polite"><span className={cn("rounded-full px-2 py-1 text-xs", chip[current])}>{t(current)}</span></dd></div>
          </dl>
          {next && (
            <button
              type="button"
              onClick={() => setStatus((all) => all.map((v, i) => (i === picked ? next : v)))}
              className="mt-5 min-h-11 w-full cursor-pointer rounded-xl bg-primary px-4 text-sm font-medium text-on-primary transition-opacity hover:opacity-90 active:opacity-80"
            >
              {next === "confirmed" ? t("confirm") : t("complete")}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}

function ClinicSite() {
  const t = useTranslations("site.preview");
  const s = useTranslations("site.sample");
  const services = (s.raw("services") as string[]).slice(0, 3);
  const nav = t.raw("siteNav") as string[];
  return (
    <div>
      <div className="flex items-center gap-6 border-b border-line px-6 py-4">
        <span className="flex items-center gap-2 font-semibold"><span className="grid size-8 place-items-center rounded-lg bg-ink text-ground"><Stethoscope className="size-4" aria-hidden="true" /></span>{s("clinic")}</span>
        <ul className="ms-auto hidden gap-5 text-sm text-muted md:flex">{nav.map((n) => <li key={n}>{n}</li>)}</ul>
      </div>
      <div className="grid gap-8 p-6 md:grid-cols-[3fr_2fr] md:p-10">
        <div>
          <p className="max-w-[16ch] text-3xl leading-tight font-semibold md:text-4xl">{t("siteHero")}</p>
          <p className="mt-3 max-w-[40ch] text-muted">{t("siteSub")}</p>
          <span className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-ink px-5 text-sm font-medium text-ground">{t("siteBook")}</span>
        </div>
        <div className="grid gap-3">
          <p className="font-semibold">{t("siteServices")}</p>
          {services.map((name, i) => (
            <div key={name} className="flex items-center justify-between rounded-xl bg-ground px-4 py-3 text-sm">
              <span>{name}</span>
              <span className="text-muted">{s("minutes", { n: [20, 45, 60][i] ?? 30 })}</span>
            </div>
          ))}
          <div className="mt-2 rounded-xl border border-line px-4 py-3 text-sm">
            <p className="font-medium">{t("siteHours")}</p>
            <p dir="ltr" className="mt-1 text-muted rtl:text-end">{t("siteHoursText")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
