import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState, NoPermission } from "@/components/ui";
import { can, scopedDoctorId } from "@/modules/rbac/policy";
import { listBranches } from "@/modules/branches/service";
import { listServices } from "@/modules/services/service";
import { listDoctors } from "@/modules/doctors/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { staffBookAction } from "@/app/app/[clinic]/actions";
import { NewForm } from "@/features/clinic-appointments/new-form";

/** New appointment in the workspace look, booked through the real staffBookAction (spec 2026-12-12-clinic-appointments-design.md). */
export default async function NewAppointmentPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, i18n, msgs, base } = await pageContext(params);
  if (!can(ctx, "appointments.create")) return <NoPermission text={t("state.noPermission")} />;
  const [branches, services, doctors] = await Promise.all([listBranches(ctx, { activeOnly: true }), listServices(ctx), listDoctors(ctx)]);
  const own = scopedDoctorId(ctx);
  const activeDoctors = doctors.filter((d) => d.isActive && (!own || d.id === own));
  const active = services.filter((s) => s.isActive);
  if (!branches.length || !active.length) return <EmptyState text={t("state.empty")} />;
  const k = (key: string) => t(`ap.form.${key}` as Parameters<typeof t>[0]);

  return (
    <div className="@container text-ink">
      <Breadcrumbs label={t("ap.list")} parent={{ href: `${base}/appointments`, text: t("ap.title") }} current={t("ap.new")} />
      <h1 className="mt-2 mb-6 text-3xl font-semibold">{t("ap.new")}</h1>
      <NewForm
        slug={slug} action={staffBookAction.bind(null, slug)} msgs={msgs} intlLocale={i18n.intl} canFind={can(ctx, "patients.read")}
        branches={branches.map((b) => ({ id: b.id, name: b.name, timezone: b.timezone }))}
        services={active.map((s) => ({ id: s.id, name: s.name, doctorIds: activeDoctors.filter((d) => d.serviceIds.includes(s.id)).map((d) => d.id) }))}
        doctors={activeDoctors.map((d) => ({ id: d.id, name: d.displayName }))}
        texts={{
          where: k("where"), branch: k("branch"), service: k("service"), doctor: k("doctor"), anyDoctor: k("anyDoctor"), when: k("when"),
          date: k("date"), slots: k("slots"), loading: k("loading"), empty: k("noSlots"), error: k("slotError"),
          patient: k("patient"), find: k("find"), findHint: k("findHint"), noMatch: k("noMatch"), picked: k("picked"), change: k("change"),
          newPatient: k("newPatient"), name: k("name"), email: k("email"), phone: k("phone"), channel: k("channel"),
          channels: { staff: t("ap.source.staff"), phone: t("ap.source.phone"), desk: t("ap.source.desk") },
          note: k("note"), hold: k("hold"), soon: t("ap.soon"), book: k("book"),
        }}
      />
    </div>
  );
}
