import { List, Plus } from "lucide-react";
import Link from "next/link";
import { NoPermission } from "@/components/ui";
import { button } from "@/components/ui/button";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can, scopedDoctorId } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listBranches } from "@/modules/branches/service";
import { shortName } from "@/modules/dashboard/service";
import { calendarDays, parseDay, parseView } from "@/modules/dashboard/compute";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { formats, type DashQuery } from "@/features/clinic-dashboard/format";
import { CalendarPanel } from "@/features/clinic-dashboard/calendar";
import { STATUSES } from "@/features/clinic-dashboard/status";

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Appointments calendar: the dashboard's calendar panel on its own page (spec 2026-12-12-clinic-appointments-design.md). */
export default async function AppointmentsCalendarPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ ctx, t, i18n, base }, sp] = await Promise.all([pageContext(params), searchParams]);
  if (!can(ctx, "appointments.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = formats(i18n.intl, tz);
  const today = localDate(new Date(), tz);
  const doctorOnly = scopedDoctorId(ctx) !== null;
  const q: DashQuery = {
    range: "today", view: parseView(one(sp.view)), date: parseDay(one(sp.date), today),
    doctor: doctorOnly ? "" : one(sp.doctor), branch: one(sp.branch),
    status: (STATUSES as readonly string[]).includes(one(sp.status)) ? one(sp.status) : "",
  };
  const days = calendarDays(q.view, q.date);
  const [doctors, branches] = await Promise.all([doctorOnly ? null : listDoctors(ctx), listBranches(ctx)]);
  const doctorId = doctors?.some((d) => d.id === q.doctor) ? q.doctor : undefined;
  const branchId = branches.some((b) => b.id === q.branch) ? q.branch : undefined;
  const fullNames = can(ctx, "patients.read");
  const appts = (await listAppointments(ctx, { from: zonedToUtc(days[0]!, "00:00", tz), to: zonedToUtc(addDaysISO(days.at(-1)!, 1), "00:00", tz), doctorId, branchId }))
    .filter((a) => !q.status || a.status === q.status)
    .map((a) => ({ id: a.id, startsAt: a.startsAt, status: a.status, patient: fullNames ? a.patientName : shortName(a.patientName), serviceName: a.serviceName, doctorName: a.doctorName }));

  return (
    <div className="@container text-ink" data-testid="ap-calendar">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{t("ap.calendar")}</h1>
          <p className="text-muted">{t("ap.zone", { zone: tz })}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link href={`${base}/appointments`} className={button("quiet", "grow rounded-full")}><List aria-hidden className="size-5" strokeWidth={1.75} />{t("ap.list")}</Link>
          {can(ctx, "appointments.create") && <Link href={`${base}/appointments/new`} className={button("primary", "grow rounded-full")}><Plus aria-hidden className="size-5" />{t("ap.new")}</Link>}
        </div>
      </header>
      <CalendarPanel
        t={t} f={f} base={base} q={q} tz={tz} today={today} days={days} appts={appts} path="/appointments/calendar"
        doctors={doctors?.filter((d) => d.isActive).map((d) => ({ id: d.id, name: d.displayName })) ?? null}
        branches={branches.map((b) => ({ id: b.id, name: b.name }))}
      />
    </div>
  );
}
