import { CalendarPlus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { hoursAction, toggleDoctorAction, updateDoctorAction } from "@/app/app/[clinic]/actions";
import { isRowId } from "@/app/app/[clinic]/appointment-input";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listServices } from "@/modules/services/service";
import { listBranches, listWorkingHours } from "@/modules/branches/service";
import { ApptStatusBadge } from "@/features/clinic-app/dashboard/appt-status";
import type { ApptStatus } from "@/features/clinic-appointments/query";
import { ptFormat } from "@/features/clinic-patients/format";
import { doctorFigures } from "@/features/clinic-manage/compute";
import { DoctorFields } from "@/features/clinic-manage/doctor-fields";
import { ActiveSwitch, Avatar, Figures, Panel, Saved } from "@/features/clinic-manage/ui";
import { WeekHours } from "@/features/clinic-manage/week-hours";

/** A doctor's file: figures, the next 7 days, details and services, weekly hours per branch, active switch. */
export default async function DoctorFilePage({ params, searchParams }: { params: Promise<{ clinic: string; id: string }>; searchParams: Promise<{ created?: string }> }) {
  const p = await params;
  const [{ slug, ctx, t, msgs, base }, sp, tm, locale] = await Promise.all([pageContext(Promise.resolve(p)), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "doctors.manage")) return <NoPermission text={t("state.noPermission")} />;
  if (!isRowId(p.id)) notFound();
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const now = new Date();
  const today = localDate(now, tz);
  const readAppts = can(ctx, "appointments.read");
  const [doctors, services, branches, hours, appts] = await Promise.all([
    listDoctors(ctx), listServices(ctx), listBranches(ctx), listWorkingHours(ctx),
    readAppts ? listAppointments(ctx, { from: zonedToUtc(addDaysISO(today, -30), "00:00", tz), to: zonedToUtc(addDaysISO(today, 8), "00:00", tz), doctorId: p.id }) : Promise.resolve([]),
  ]);
  const d = doctors.find((x) => x.id === p.id);
  if (!d) notFound();
  const fig = doctorFigures(appts, d.id, now, tz);
  const upcoming = appts.filter((a) => (a.status === "pending" || a.status === "confirmed") && a.startsAt.getTime() > now.getTime()).slice(0, 8);
  const name = d.title ? `${d.title} ${d.displayName}` : d.displayName;
  const hourTexts = { day: tm("hours.day"), from: tm("hours.from"), to: tm("hours.to"), break: tm("hours.break"), save: tm("hours.save"), hint: tm("hours.hint") };
  const rowsAt = (branchId: string) => hours.filter((h) => h.doctorId === d.id && h.branchId === branchId).map((h) => ({ weekday: h.weekday, startTime: h.start, endTime: h.end, kind: h.kind }));

  return (
    <div className="@container text-ink" data-testid="mg-doctor">
      <Breadcrumbs label={tm("team.doctors.title")} parent={{ href: `${base}/doctors`, text: tm("team.doctors.title") }} current={name} />
      <Saved show={sp.created === "1"} text={tm("c.saved")} />
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={d.displayName} size="lg" />
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold"><bdi>{name}</bdi></h1>
            <p className="mt-1 text-muted">{d.specialty ?? tm("c.none")} · {tm("team.doctor.since", { date: f.date(d.createdAt) })}</p>
          </div>
        </div>
        {d.isActive && can(ctx, "appointments.create") && (
          <Link href={`${base}/appointments/new?doctor=${d.id}`} className={button("primary", "w-full rounded-full sm:w-auto")}><CalendarPlus aria-hidden className="size-5" strokeWidth={1.75} />{tm("team.doctor.book")}</Link>
        )}
      </header>

      <div className="mt-6 grid items-start gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-4">
          {readAppts && (
            <Panel id="figures" title={tm("team.doctor.upcoming")}>
              <Figures items={[
                { label: tm("team.doctors.today"), value: f.n(fig.today), tone: "text-primary" },
                { label: tm("team.doctors.week"), value: f.n(fig.week) },
                { label: tm("team.doctors.done30"), value: f.n(fig.done30), tone: "text-good-ink" },
                { label: tm("team.doctors.noShow30"), value: f.n(fig.noShow30), tone: fig.noShow30 ? "text-warn-ink" : undefined },
              ]} />
              {upcoming.length === 0 ? <p className="mt-4 text-muted">{tm("team.doctor.noUpcoming")}</p> : (
                <ol className="mt-4">
                  {upcoming.map((a) => (
                    <li key={a.id} className="relative flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/50 py-3 first:border-0 hover:bg-sky/25">
                      <span className="w-28 shrink-0"><span className="block font-medium">{localDate(a.startsAt, tz) === today ? tm("c.today") : f.day(a.startsAt, now)}</span><span className="block text-sm text-muted tabular-nums">{f.time(a.startsAt)}</span></span>
                      <span className="min-w-0 flex-1">
                        <Link href={`${base}/appointments/${a.id}`} className="font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"><bdi>{a.patientName}</bdi></Link>
                        <span className="block text-sm text-muted"><bdi>{a.serviceName}</bdi> · <bdi>{a.branchName}</bdi></span>
                      </span>
                      <ApptStatusBadge value={a.status as ApptStatus} />
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          )}
          {branches.filter((b) => b.isActive).map((b) => {
            const rows = rowsAt(b.id);
            return (
              <Panel key={b.id} id={`h-${b.id}`} title={tm("team.doctor.hoursAt", { branch: b.name })}>
                {rows.length === 0 && <p className="mb-3 rounded-2xl bg-sky/50 px-4 py-2.5 text-sm">{tm("team.doctor.hoursUnset")}</p>}
                <WeekHours idPrefix={`h-${b.id}`} rows={rows} action={hoursAction.bind(null, slug, b.id, d.id)} msgs={msgs} locale={locale} texts={hourTexts} />
              </Panel>
            );
          })}
        </div>
        <div className="grid min-w-0 gap-4">
          <Panel id="status" title={tm("c.status")}>
            <ActiveSwitch active={d.isActive} action={toggleDoctorAction.bind(null, slug, d.id, !d.isActive)} msgs={msgs} texts={{
              active: tm("c.active"), inactive: tm("c.inactive"), activate: tm("c.activate"), deactivate: tm("c.deactivate"),
              activeHint: tm("team.doctor.activeHint"), inactiveHint: tm("team.doctor.inactiveHint"),
            }} />
          </Panel>
          <Panel id="details" title={tm("team.doctor.details")}>
            <ActionForm action={updateDoctorAction.bind(null, slug, d.id)} messages={msgs} className="grid gap-5">
              <DoctorFields t={tm} services={services.filter((s) => s.isActive || d.serviceIds.includes(s.id)).map((s) => ({ id: s.id, name: s.name }))} d={d} />
              <SubmitButton className={button("primary", "justify-self-start rounded-full")}>{tm("c.saveChanges")}</SubmitButton>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
