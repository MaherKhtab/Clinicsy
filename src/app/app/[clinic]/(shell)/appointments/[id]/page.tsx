import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { BookingFields } from "@/components/booking-fields";
import { Badge, Card, Field, PageHeader, STATUS_TONE } from "@/components/ui";
import { can, canAccessAppointment } from "@/modules/rbac/policy";
import { getAppointmentDetail } from "@/modules/appointments/service";
import { AppError } from "@/lib/errors";
import { formatLocal, localDate } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "@/app/app/[clinic]/_page";
import { cancelAppointmentAction, rescheduleAppointmentAction, statusAction } from "@/app/app/[clinic]/actions";

export default async function AppointmentDetailPage({ params }: { params: Promise<{ clinic: string; id: string }> }) {
  const p = await params;
  const { slug, ctx, t, i18n, msgs } = await pageContext(Promise.resolve(p));
  let d;
  try {
    d = await getAppointmentDetail(ctx, p.id);
  } catch (e) {
    if (e instanceof AppError && (e.code === "NOT_FOUND" || e.code === "FORBIDDEN")) notFound();
    throw e;
  }
  const a = d.appt;
  const active = a.status === "pending" || a.status === "confirmed";
  const scoped = canAccessAppointment(ctx, a);
  return (
    <>
      <PageHeader title={`${d.patientName} · ${d.serviceName}`} subtitle={<Badge tone={STATUS_TONE[a.status]}>{t(`status.${a.status}` as DictKey)}</Badge>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <dl className="grid grid-cols-3 gap-2 text-sm">
            <dt className="text-slate-500">{t("common.date")}</dt><dd className="col-span-2">{formatLocal(a.startsAt, d.branchTz, i18n.intl, { dateStyle: "full", timeStyle: "short" })}</dd>
            <dt className="text-slate-500">{t("appt.doctor")}</dt><dd className="col-span-2">{d.doctorName}</dd>
            <dt className="text-slate-500">{t("appt.branch")}</dt><dd className="col-span-2">{d.branchName}</dd>
            <dt className="text-slate-500">{t("common.email")}</dt><dd className="col-span-2">{d.patientEmail ?? "—"}</dd>
            <dt className="text-slate-500">{t("common.phone")}</dt><dd className="col-span-2">{d.patientPhone ?? "—"}</dd>
            <dt className="text-slate-500">{t("appt.note")}</dt><dd className="col-span-2 whitespace-pre-wrap">{a.patientNote ?? "—"}</dd>
          </dl>
          {scoped && can(ctx, "appointments.update") && (
            <div className="mt-4 flex flex-wrap gap-2">
              {a.status === "pending" && <ActionForm action={statusAction.bind(null, slug, a.id, "confirmed")} messages={msgs} className=""><SubmitButton className="btn-secondary">{t("appt.confirm")}</SubmitButton></ActionForm>}
              {(a.status === "confirmed" || a.status === "no_show") && <ActionForm action={statusAction.bind(null, slug, a.id, "completed")} messages={msgs} className=""><SubmitButton className="btn-secondary">{t("appt.markCompleted")}</SubmitButton></ActionForm>}
              {a.status === "confirmed" && <ActionForm action={statusAction.bind(null, slug, a.id, "no_show")} messages={msgs} className=""><SubmitButton className="btn-secondary">{t("appt.markNoShow")}</SubmitButton></ActionForm>}
            </div>
          )}
        </Card>
        <Card title={t("appt.history")}>
          <ol className="space-y-2 text-sm">
            {d.events.map((e) => (
              <li key={e.id} className="flex justify-between border-b border-slate-100 pb-1">
                <span>{t(`event.${e.type}` as DictKey)} <span className="text-slate-500">({t(`actor.${e.actorKind}` as DictKey)})</span></span>
                <time className="text-slate-500">{formatLocal(e.createdAt, d.branchTz, i18n.intl)}</time>
              </li>
            ))}
          </ol>
        </Card>
        {active && scoped && can(ctx, "appointments.update") && (
          <Card title={t("appt.reschedule")}>
            <ActionForm action={rescheduleAppointmentAction.bind(null, slug, a.id)} messages={msgs}>
              <BookingFields
                endpoint={`/api/app/${slug}/slots`} branches={[]} services={[]} doctors={[]}
                fixed={{ branchId: a.branchId, serviceId: a.serviceId, doctorId: a.doctorId, exclude: a.id }}
                timezone={d.branchTz} intlLocale={i18n.intl} initialDate={localDate(a.startsAt, d.branchTz)}
                labels={{ branch: "", service: "", doctor: "", anyDoctor: "", date: t("common.date"), slots: t("appt.slots"), loading: t("common.loading"), empty: t("appt.noSlots"), error: t("state.error") }}
              />
              <SubmitButton>{t("appt.reschedule")}</SubmitButton>
            </ActionForm>
          </Card>
        )}
        {active && scoped && can(ctx, "appointments.cancel") && (
          <Card title={t("appt.cancel")}>
            <ActionForm action={cancelAppointmentAction.bind(null, slug, a.id)} messages={msgs}>
              <Field label={t("appt.reason")} name="reason"><input id="reason" name="reason" maxLength={300} className="input" /></Field>
              <SubmitButton className="btn-danger">{t("appt.cancel")}</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
