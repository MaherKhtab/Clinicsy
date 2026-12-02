import { Plus } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { button } from "@/components/ui/button";
import { RiseTitle, Segmented } from "@/components/ui/fernly";
import { activity, alerts, ranges, scope, todayCards, todayOf, toRow, upcoming } from "../compute";
import { can, type Workspace } from "../contract";
import { dashboardHref, type DashboardQuery } from "../query";
import type { Membership } from "../store";
import { dayFormat, minutesOf } from "../time";
import { ActivityPanel, AlertsPanel } from "./activity";
import { CalendarPanel } from "./calendar";
import { NextCard } from "./next-card";
import { StatsPanel } from "./stats";
import { TodayCards } from "./today-cards";
import { UpcomingPanel } from "./upcoming";

const SHOWN = 7;

export function DashboardPage({ workspace, member, user, query }: { workspace: Workspace; member: Membership; user: string; query: DashboardQuery }) {
  const t = useTranslations("app");
  const f = dayFormat(useLocale());
  const w = scope(workspace, member);
  const today = todayOf(w);
  const time = w.now.slice(11);
  const hour = Number(time.slice(0, 2));
  const coming = upcoming(w, query.range);
  const next = coming[0] && toRow(w, coming[0]);
  const book = can.book(member.role);

  return (
    <div className="@container">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <RiseTitle text={t(`head.${hour < 12 ? "morning" : hour < 18 ? "day" : "evening"}`, { name: user.split(" ")[0] ?? user })} />
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
            <bdi className="font-medium text-ink">{member.name}</bdi>
            <span>{t("head.asOf", { day: f.full(today), time })}</span>
            <strong className="rounded-md bg-warn px-2 py-0.5 text-sm font-medium text-warn-ink">{t("head.demo")}</strong>
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-3 @min-[40rem]:w-auto @min-[40rem]:flex-nowrap">
          <Segmented label={t("range.label")} className="flex-1 basis-64" options={ranges.map((r) => ({ href: dashboardHref(query, { range: r }), text: t(`range.${r}`), on: r === query.range }))} />
          {book && (
            <Link href="/workspace/appointments/new" className={button("primary", "min-h-13 flex-1 rounded-full px-6 whitespace-nowrap")}><Plus aria-hidden className="size-5" />{t("create.open")}</Link>
          )}
        </div>
      </header>

      <TodayCards cards={todayCards(w)} query={query} time={time} />

      <div className="mt-4 grid gap-4 @min-[60rem]:grid-cols-12">
        <UpcomingPanel rows={coming.slice(0, SHOWN).map((a) => toRow(w, a))} total={coming.length} clinicId={w.clinicId} today={today} editable={book} f={f} className="@min-[60rem]:col-span-8" />
        <NextCard
          key={next?.id ?? "none"}
          next={next && { patient: next.patient, service: next.service, doctor: next.doctor, when: next.day === today ? null : f.long(next.day), start: next.start }}
          seconds={next ? (Math.round((Date.parse(`${next.day}T00:00Z`) - Date.parse(`${today}T00:00Z`)) / 60_000) + next.start - minutesOf(time)) * 60 : 0}
          className="@min-[60rem]:col-span-4"
        />
        <CalendarPanel book={book} w={w} query={query} f={f} className="@min-[60rem]:col-span-12" />
        <ActivityPanel data={activity(w, query.range)} today={today} f={f} className={can.alerts(member.role) ? "@min-[60rem]:col-span-7" : "@min-[60rem]:col-span-12"} />
        {can.alerts(member.role) && <AlertsPanel list={alerts(workspace)} className="@min-[60rem]:col-span-5" />}
        {can.stats(member.role) && <StatsPanel w={w} range={query.range} planId={member.planId} f={f} className="@min-[60rem]:col-span-12" />}
      </div>
    </div>
  );
}
