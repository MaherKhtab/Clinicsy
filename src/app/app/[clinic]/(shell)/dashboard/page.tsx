import { pageContext } from "@/app/app/[clinic]/_page";
import { requireUser } from "@/modules/auth/session";
import { can, scopedDoctorId } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listBranches } from "@/modules/branches/service";
import { getActivity, getAlerts, getStats, getTodayCards, getUpcoming, shortName } from "@/modules/dashboard/service";
import { calendarDays, parseDay, parseRange, parseView } from "@/modules/dashboard/compute";
import { addDaysISO, localDate, localTime, zonedToUtc } from "@/lib/time";
import { formats, type DashQuery } from "@/features/clinic-dashboard/format";
import { DashHeader } from "@/features/clinic-dashboard/header";
import { TodayCards } from "@/features/clinic-dashboard/today-cards";
import { UpcomingPanel } from "@/features/clinic-dashboard/upcoming";
import { NextCard } from "@/features/clinic-dashboard/next-card";
import { CalendarPanel } from "@/features/clinic-dashboard/calendar";
import { ActivityPanel, AlertsPanel } from "@/features/clinic-dashboard/activity";
import { StatsPanel } from "@/features/clinic-dashboard/stats";
import { STATUSES } from "@/features/clinic-dashboard/status";

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
/** "Dr. Sara Haddad" → "Sara": a title is not a name to greet. */
const firstName = (full: string) => full.trim().replace(/^(dr\.?|prof\.?|د\.)\s+/i, "").split(/\s+/)[0] || full;

/** Clinic dashboard, Blueprint 3.1 (spec 2026-12-12-clinic-dashboard-design.md). Each section is loaded only for members allowed to see it. */
export default async function DashboardPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ slug, ctx, i18n, t, msgs, base }, user, sp] = await Promise.all([pageContext(params), requireUser(), searchParams]);
  const tz = ctx.clinic.timezone;
  const now = new Date();
  const today = localDate(now, tz);
  const f = formats(i18n.intl, tz);

  const read = can(ctx, "appointments.read");
  const manage = can(ctx, "settings.manage");
  const doctorOnly = scopedDoctorId(ctx) !== null;
  const q: DashQuery = {
    range: parseRange(one(sp.range)), view: parseView(one(sp.view)), date: parseDay(one(sp.date), today),
    doctor: doctorOnly ? "" : one(sp.doctor), branch: one(sp.branch),
    status: (STATUSES as readonly string[]).includes(one(sp.status)) ? one(sp.status) : "",
  };
  const days = calendarDays(q.view, q.date);

  const [cards, upcoming, activity, alerts, stats, doctors, branches] = await Promise.all([
    read ? getTodayCards(ctx, now) : null,
    read ? getUpcoming(ctx, q.range, now) : null,
    read ? getActivity(ctx, q.range, 8) : null,
    manage ? getAlerts(ctx) : null,
    manage ? getStats(ctx, q.range, now) : null,
    read && !doctorOnly ? listDoctors(ctx) : null,
    read ? listBranches(ctx) : null,
  ]);
  const doctorId = doctors?.some((d) => d.id === q.doctor) ? q.doctor : undefined;
  const branchId = branches?.some((b) => b.id === q.branch) ? q.branch : undefined;
  const appts = read
    ? (await listAppointments(ctx, { from: zonedToUtc(days[0]!, "00:00", tz), to: zonedToUtc(addDaysISO(days.at(-1)!, 1), "00:00", tz), doctorId, branchId }))
      .filter((a) => !q.status || a.status === q.status)
      .map((a) => ({ id: a.id, startsAt: a.startsAt, status: a.status, patient: shortName(a.patientName), serviceName: a.serviceName, doctorName: a.doctorName }))
    : [];

  const first = upcoming?.rows[0];
  const firstDay = first && localDate(first.startsAt, tz);
  const span = { 4: "@min-[60rem]:col-span-4", 5: "@min-[60rem]:col-span-5", 7: "@min-[60rem]:col-span-7", 8: "@min-[60rem]:col-span-8", 12: "@min-[60rem]:col-span-12" } as const;

  return (
    <div className="@container text-ink">
      <DashHeader
        t={t} base={base} q={q} hour={Number(localTime(now, tz).slice(0, 2))}
        firstName={firstName(user.fullName)} clinicName={ctx.clinic.name} today={f.long(today)}
        siteHref={`/site/${ctx.clinic.slug}`} newHref={can(ctx, "appointments.create") ? `${base}/appointments/new` : null}
        alerts={alerts ? alerts.length : null}
      />

      {!read && !manage && <p className="mt-8 rounded-2xl bg-paper px-5 py-6 text-muted">{t("dash.nothing")}</p>}

      {cards && <TodayCards t={t} base={base} q={q} today={today} cards={cards} />}

      <div className="mt-4 grid gap-4 @min-[60rem]:grid-cols-12">
        {upcoming && (
          <>
            <UpcomingPanel
              t={t} f={f} base={base} slug={slug} tz={tz} today={today} data={upcoming} msgs={msgs}
              canConfirm={can(ctx, "appointments.update") && !doctorOnly} className={span[8]}
            />
            <NextCard
              className={span[4]}
              texts={{ title: t("dash.next.title"), none: t("dash.next.none"), left: t("dash.next.left"), now: t("dash.next.now") }}
              next={first ? {
                patient: first.patient, service: first.serviceName, doctor: first.doctorName, time: f.time(first.startsAt),
                day: firstDay !== today ? f.long(firstDay!) : null, seconds: Math.round((first.startsAt.getTime() - now.getTime()) / 1000),
              } : null}
            />
          </>
        )}
        {read && (
          <CalendarPanel
            t={t} f={f} base={base} q={q} tz={tz} today={today} days={days} appts={appts}
            doctors={doctors?.filter((d) => d.isActive).map((d) => ({ id: d.id, name: d.displayName })) ?? null}
            branches={branches?.map((b) => ({ id: b.id, name: b.name })) ?? null}
            className={span[12]}
          />
        )}
        {activity && <ActivityPanel t={t} f={f} base={base} tz={tz} today={today} events={activity} className={alerts ? span[7] : span[12]} />}
        {alerts && <AlertsPanel t={t} base={base} list={alerts} className={activity ? span[5] : span[12]} />}
        {stats && <StatsPanel t={t} f={f} base={base} today={today} s={stats} canBilling={can(ctx, "billing.manage")} className={span[12]} />}
      </div>
    </div>
  );
}
