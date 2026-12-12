import { Plus } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { button } from "@/components/ui/button";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can, scopedDoctorId } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listBranches, listWorkingHours } from "@/modules/branches/service";
import { shortName } from "@/modules/dashboard/service";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { ZoneNote } from "@/features/clinic-app/appointments/zone-note";
import { dayFormat, monthGrid, weekOf } from "@/features/clinic-app/time";
import { offsetLabel } from "@/features/clinic-app/zone";
import { parseCalQuery } from "@/features/clinic-appointments/calendar";
import { CalendarPanel } from "@/features/clinic-appointments/calendar-panel";
import { offsetMinutes } from "@/features/clinic-appointments/query";

type Search = Record<string, string | string[] | undefined>;

/** Appointments calendar in the workspace look, on the real backend (spec 2026-12-12-clinic-appointments-design.md). */
export default async function AppointmentsCalendarPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ ctx, t, base }, sp, ta, locale] = await Promise.all([pageContext(params), searchParams, getTranslations("appt"), getLocale()]);
  if (!can(ctx, "appointments.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const now = new Date();
  const today = localDate(now, tz);
  const own = scopedDoctorId(ctx);
  const q = parseCalQuery(sp);
  if (own) q.doctor = own;
  const day = q.date || today;
  const days = q.view === "day" ? [day] : q.view === "week" ? weekOf(day) : monthGrid(day);
  const [doctors, branches, hours] = await Promise.all([listDoctors(ctx), listBranches(ctx), listWorkingHours(ctx)]);
  const active = doctors.filter((d) => d.isActive && (!own || d.id === own));
  if (!active.some((d) => d.id === q.doctor)) q.doctor = "";
  if (!branches.some((b) => b.id === q.branch)) q.branch = "";
  const fullNames = can(ctx, "patients.read");
  const appts = (await listAppointments(ctx, { from: zonedToUtc(days[0]!, "00:00", tz), to: zonedToUtc(addDaysISO(days.at(-1)!, 1), "00:00", tz), doctorId: q.doctor || undefined }))
    .map((a) => ({ id: a.id, startsAt: a.startsAt, endsAt: a.endsAt, status: a.status, doctorId: a.doctorId, branchId: a.branchId, patient: fullNames ? a.patientName : shortName(a.patientName), service: a.serviceName }));

  return (
    <div className="@container text-ink" data-testid="ap-calendar">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{ta("calendar")}</h1>
          <ZoneNote zone={tz} offset={offsetLabel(offsetMinutes(zonedToUtc(day, "12:00", tz), tz))} />
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link href={`${base}/appointments`} className={button("quiet", "grow rounded-full")}>{ta("list")}</Link>
          {can(ctx, "appointments.create") && <Link href={`${base}/appointments/new`} className={button("primary", "grow rounded-full")}><Plus aria-hidden className="size-5" />{ta("new")}</Link>}
        </div>
      </header>
      <CalendarPanel
        q={q} base={`${base}/appointments/calendar`} appBase={base} tz={tz} today={today} now={now} f={dayFormat(locale)} book={can(ctx, "appointments.create")}
        doctors={active.map((d) => ({ id: d.id, name: d.displayName }))}
        branches={branches.map((b) => ({ id: b.id, name: b.name }))}
        hours={hours.map((h) => ({ doctorId: h.doctorId, branchId: h.branchId, weekday: h.weekday, start: h.start, end: h.end, kind: h.kind }))}
        appts={appts}
      />
    </div>
  );
}
