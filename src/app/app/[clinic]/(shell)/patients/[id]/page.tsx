import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, EmptyState, NoPermission, PageHeader, STATUS_TONE } from "@/components/ui";
import { PatientFields } from "@/components/patient-fields";
import { can } from "@/modules/rbac/policy";
import { getPatient } from "@/modules/patients/service";
import { AppError } from "@/lib/errors";
import { formatLocal } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "@/app/app/[clinic]/_page";
import { erasePatientAction, updatePatientAction } from "@/app/app/[clinic]/actions";

export default async function PatientDetail({ params }: { params: Promise<{ clinic: string; id: string }> }) {
  const p = await params;
  const { slug, ctx, t, i18n, msgs, base } = await pageContext(Promise.resolve(p));
  if (!can(ctx, "patients.read")) return <NoPermission text={t("state.noPermission")} />;
  let data;
  try {
    data = await getPatient(ctx, p.id);
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const { patient, history } = data;
  const manage = can(ctx, "patients.manage");
  return (
    <>
      <PageHeader title={patient.fullName} actions={
        <>
          {can(ctx, "appointments.create") && <Link className="btn-primary" href={`${base}/appointments/new?patientId=${patient.id}`}>{t("appt.new")}</Link>}
          {manage && <a className="btn-secondary" href={`/api/app/${slug}/patients/${patient.id}/export`}>{t("patients.export")}</a>}
        </>
      } />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          {manage ? (
            <ActionForm action={updatePatientAction.bind(null, slug, patient.id)} messages={msgs}>
              <PatientFields t={t} v={patient} />
              <SubmitButton>{t("common.save")}</SubmitButton>
            </ActionForm>
          ) : (
            <dl className="text-sm"><dt>{t("common.email")}</dt><dd>{patient.email ?? "—"}</dd><dt>{t("common.phone")}</dt><dd>{patient.phone ?? "—"}</dd></dl>
          )}
        </Card>
        <Card title={t("appt.history")}>
          {history.length === 0 ? <EmptyState text={t("state.empty")} /> : (
            <ul className="space-y-2 text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex justify-between">
                  <Link className="btn-link" href={`${base}/appointments/${h.id}`}>{formatLocal(h.startsAt, ctx.clinic.timezone, i18n.intl)} · {h.serviceName}</Link>
                  <Badge tone={STATUS_TONE[h.status]}>{t(`status.${h.status}` as DictKey)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {manage && (
          <Card title={t("patients.erase")}>
            <ActionForm action={erasePatientAction.bind(null, slug, patient.id)} messages={msgs} confirm={t("patients.eraseConfirm")}>
              <SubmitButton className="btn-danger">{t("patients.erase")}</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
