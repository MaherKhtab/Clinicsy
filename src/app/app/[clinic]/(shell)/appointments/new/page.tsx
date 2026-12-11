import { ActionForm, SubmitButton } from "@/components/action-form";
import { BookingFields } from "@/components/booking-fields";
import { Card, EmptyState, Field, NoPermission, PageHeader } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { listBranches } from "@/modules/branches/service";
import { listServices } from "@/modules/services/service";
import { listDoctors } from "@/modules/doctors/service";
import { listPatients } from "@/modules/patients/service";
import { DATE_RE, localDate } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { staffBookAction } from "@/app/app/[clinic]/actions";

export default async function NewAppointmentPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<{ date?: string; patientId?: string }> }) {
  const { slug, ctx, t, i18n, msgs } = await pageContext(params);
  if (!can(ctx, "appointments.create")) return <NoPermission text={t("state.noPermission")} />;
  const sp = await searchParams;
  const [branches, services, doctors, patients] = await Promise.all([
    listBranches(ctx, { activeOnly: true }), listServices(ctx), listDoctors(ctx),
    can(ctx, "patients.read") ? listPatients(ctx) : Promise.resolve([]),
  ]);
  const activeServices = services.filter((s) => s.isActive);
  if (!branches.length || !activeServices.length) return <EmptyState text={t("state.empty")} />;
  const date = sp.date && DATE_RE.test(sp.date) ? sp.date : localDate(new Date(), ctx.clinic.timezone);

  return (
    <>
      <PageHeader title={t("appt.new")} />
      <Card>
        <ActionForm action={staffBookAction.bind(null, slug)} messages={msgs}>
          <BookingFields
            endpoint={`/api/app/${slug}/slots`}
            branches={branches.map((b) => ({ id: b.id, name: b.name }))}
            services={activeServices.map((s) => ({ id: s.id, name: s.name, durationMinutes: s.durationMinutes, doctorIds: doctors.filter((d) => d.serviceIds.includes(s.id)).map((d) => d.id) }))}
            doctors={doctors.filter((d) => d.isActive).map((d) => ({ id: d.id, name: d.displayName }))}
            timezone={branches[0]!.timezone}
            intlLocale={i18n.intl}
            initialDate={date}
            labels={{
              branch: t("appt.branch"), service: t("appt.service"), doctor: t("appt.doctor"), anyDoctor: t("appt.anyDoctor"),
              date: t("common.date"), slots: t("appt.slots"), loading: t("common.loading"), empty: t("appt.noSlots"), error: t("state.error"),
            }}
          />
          <fieldset className="space-y-3 rounded border border-slate-200 p-3">
            <legend className="px-1 text-sm font-medium">{t("appt.patient")}</legend>
            {patients.length > 0 && (
              <Field label={t("appt.existingPatient")} name="patientId">
                <select id="patientId" name="patientId" className="input" defaultValue={sp.patientId ?? ""}>
                  <option value="">—</option>
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}{p.email ? ` · ${p.email}` : ""}</option>)}
                </select>
              </Field>
            )}
            <p className="text-sm text-slate-600">{t("appt.newPatient")}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t("auth.fullName")} name="fullName"><input id="fullName" name="fullName" className="input" /></Field>
              <Field label={t("common.email")} name="email"><input id="email" name="email" type="email" className="input" /></Field>
              <Field label={t("common.phone")} name="phone"><input id="phone" name="phone" className="input" /></Field>
            </div>
          </fieldset>
          <Field label={t("appt.note")} name="patientNote"><textarea id="patientNote" name="patientNote" maxLength={500} className="input" /></Field>
          <SubmitButton>{t("appt.book")}</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
