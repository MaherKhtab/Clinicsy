"use client";

import { CalendarCheck2, Clock, Globe, LayoutDashboard, Stethoscope, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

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
 * 3. Product preview: the clinic dashboard and a sample clinic website in one app frame.
 * Sample data only, changed locally: picking an appointment and confirming it shows how the real calendar works.
 */
export function ProductPreview() {
  const t = useTranslations("site.preview");
  const [tab, setTab] = useState<"dashboard" | "site">("dashboard");
  const id = useId();
  const tabs = [["dashboard", LayoutDashboard], ["site", Globe]] as const;
  return (
    <div className="mt-10">
      <div role="tablist" aria-label={t("tabs")} className="inline-flex rounded-full border border-line bg-paper p-1">
        {tabs.map(([key, Icon]) => (
          <button
            key={key}
            role="tab"
            type="button"
            id={`${id}-${key}-tab`}
            aria-selected={tab === key}
            aria-controls={`${id}-panel`}
            onClick={() => setTab(key)}
            className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-sm font-medium transition-colors", tab === key ? "bg-ink text-ground" : "text-muted hover:text-ink")}
          >
            <Icon className="size-4" aria-hidden="true" />
            {t(key)}
          </button>
        ))}
      </div>
      <div className="mt-5 overflow-hidden rounded-3xl border border-line bg-paper shadow-[0_40px_80px_-50px_color-mix(in_oklab,var(--ink)_50%,transparent)]">
        <div className="flex items-center gap-1.5 border-b border-line px-4 py-3">
          {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-line" />)}
          <span dir="ltr" className="mx-auto rounded-md bg-ground px-3 py-1 text-xs text-muted">{tab === "dashboard" ? "clinicsy.com/app" : "your-clinic.clinicsy.com"}</span>
        </div>
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}-tab`} className="min-h-[25rem]">
          {tab === "dashboard" ? <Dashboard /> : <ClinicSite />}
        </div>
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
    <div className="grid md:grid-cols-[13rem_1fr]">
      <ul className="hidden border-e border-line p-3 md:block">
        {menu.map((m, i) => {
          const Icon = menuIcons[i] ?? Clock;
          return (
            <li key={m} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm", i === 0 ? "bg-sky font-medium text-ink" : "text-muted")}>
              <Icon className="size-4" aria-hidden="true" />{m}
            </li>
          );
        })}
      </ul>
      <div className="grid gap-5 p-5 lg:grid-cols-[1fr_15rem]">
        <div className="min-w-0">
          <dl className="grid grid-cols-3 gap-3">
            {stats.map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-ground p-3">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-4 grid gap-1.5">
            {times.map((time, i) => (
              <li key={time}>
                <button
                  type="button"
                  aria-pressed={picked === i}
                  onClick={() => setPicked(i)}
                  className={cn("grid w-full min-h-11 cursor-pointer grid-cols-[3.5rem_1fr_auto] items-center gap-3 rounded-xl border px-3 py-2.5 text-start text-sm transition-colors sm:grid-cols-[3.5rem_1fr_1fr_auto]", picked === i ? "border-primary bg-sky/40" : "border-transparent hover:bg-ground")}
                >
                  <span dir="ltr" className="font-medium tabular-nums">{time}</span>
                  <span className="truncate">{patients[i]} <span className="text-muted">· {services[i]}</span></span>
                  <span className="hidden truncate text-muted sm:block">{doctors[i]}</span>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs whitespace-nowrap", chip[status[i] ?? "pending"])}>{t(status[i] ?? "pending")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <aside aria-label={t("details")} className="rounded-2xl border border-line p-4">
          <p className="text-xs text-muted">{t("details")}</p>
          <p className="mt-2 text-lg font-semibold">{patients[picked]}</p>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("time")}</dt><dd dir="ltr" className="tabular-nums">{times[picked]}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("service")}</dt><dd>{services[picked]}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("doctor")}</dt><dd className="text-end">{doctors[picked]}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">{t("status")}</dt><dd aria-live="polite"><span className={cn("rounded-full px-2.5 py-1 text-xs", chip[current])}>{t(current)}</span></dd></div>
          </dl>
          {next && (
            <button
              type="button"
              onClick={() => setStatus((all) => all.map((v, i) => (i === picked ? next : v)))}
              className="mt-5 min-h-11 w-full cursor-pointer rounded-xl bg-primary px-4 text-sm font-medium text-on-primary transition-[translate,scale] hover:-translate-y-px active:scale-[.98]"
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
        <span className="flex items-center gap-2 font-semibold"><span className="grid size-8 place-items-center rounded-lg bg-primary text-on-primary"><Stethoscope className="size-4" aria-hidden="true" /></span>{s("clinic")}</span>
        <ul className="ms-auto hidden gap-5 text-sm text-muted md:flex">{nav.map((n) => <li key={n}>{n}</li>)}</ul>
      </div>
      <div className="grid gap-8 p-6 md:grid-cols-[3fr_2fr] md:p-10">
        <div>
          <p className="max-w-[16ch] text-3xl leading-tight font-semibold md:text-4xl">{t("siteHero")}</p>
          <p className="mt-3 max-w-[40ch] text-muted">{t("siteSub")}</p>
          <span className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-medium text-on-primary">{t("siteBook")}</span>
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
