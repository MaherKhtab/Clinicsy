import { getTranslations } from "next-intl/server";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui";
import { DATE_RE, localDate } from "@/lib/time";
import { can, scopedDoctorId } from "@/modules/rbac/policy";
import { listBranches } from "@/modules/branches/service";
import { listServices } from "@/modules/services/service";
import { listDoctors } from "@/modules/doctors/service";
import { getPatient } from "@/modules/patients/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { staffBookAction } from "@/app/app/[clinic]/actions";
import { isRowId } from "@/app/app/[clinic]/appointment-input";
import { ZoneNote } from "@/features/clinic-app/appointments/zone-note";
import { offsetLabel } from "@/features/clinic-app/zone";
import { NewForm } from "@/features/clinic-appointments/new-form";
import { offsetMinutes } from "@/features/clinic-appointments/query";

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/**
 * New appointment in the workspace layout, booked through the real staffBookAction (spec 2026-12-12-clinic-appointments-design.md).
 * `?doctor=<id>&day=YYYY-MM-DD` prefills it (the calendar's "+" buttons); `?patient=<id>` picks the patient (a patient file).
 */
export default async function NewAppointmentPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ slug, ctx, t, msgs, base }, sp, ta] = await Promise.all([pageContext(params), searchParams, getTranslations("appt")]);
  const tz = ctx.clinic.timezone;
  const header = (
    <>
      <Breadcrumbs label={ta("list")} parent={{ href: `${base}/appointments`, text: ta("title") }} current={ta("new")} />
      <h1 className="text-3xl font-semibold">{ta("new")}</h1>
    </>
  );
  if (!can(ctx, "appointments.create")) return <div className="@container text-ink">{header}<p className="mt-6 rounded-[20px] bg-paper p-6">{ta("form.denied")}</p></div>;
  const [branches, services, doctors] = await Promise.all([listBranches(ctx, { activeOnly: true }), listServices(ctx), listDoctors(ctx)]);
  const own = scopedDoctorId(ctx);
  const activeDoctors = doctors.filter((d) => d.isActive && (!own || d.id === own));
  const active = services.filter((s) => s.isActive);
  if (!branches.length || !active.length) return <EmptyState text={t("state.empty")} />;
  const today = localDate(new Date(), tz);
  const doctor = activeDoctors.find((d) => d.id === one(sp.doctor));
  const patient = can(ctx, "patients.read") && isRowId(one(sp.patient)) ? await getPatient(ctx, one(sp.patient)).then((d) => d.patient, () => null) : null;
  const day = DATE_RE.test(one(sp.day)) && one(sp.day) >= today ? one(sp.day) : today;

  return (
    <div className="@container text-ink" data-testid="ap-new">
      {header}
      <ZoneNote zone={tz} offset={offsetLabel(offsetMinutes(new Date(), tz))} />
      <NewForm
        slug={slug} base={base} action={staffBookAction.bind(null, slug)} msgs={msgs} canFind={can(ctx, "patients.read")} soon={t("ap.soon")}
        branches={branches.map((b) => ({ id: b.id, name: b.name, timezone: b.timezone }))}
        services={active.map((s) => ({ id: s.id, name: s.name, duration: s.durationMinutes, doctorIds: activeDoctors.filter((d) => d.serviceIds.includes(s.id)).map((d) => d.id) }))}
        doctors={activeDoctors.map((d) => ({ id: d.id, name: d.displayName }))}
        initial={{ branchId: branches.length === 1 ? branches[0]!.id : (doctor ? branches[0]!.id : ""), doctorId: doctor?.id ?? "", day, patient: patient && { id: patient.id, fullName: patient.fullName, email: patient.email, phone: patient.phone } }}
      />
    </div>
  );
}
