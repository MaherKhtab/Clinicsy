import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, EmptyState, NoPermission, PageHeader } from "@/components/ui";
import { PatientFields } from "@/components/patient-fields";
import { can } from "@/modules/rbac/policy";
import { listPatients } from "@/modules/patients/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createPatientAction } from "@/app/app/[clinic]/actions";

export default async function PatientsPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<{ q?: string }> }) {
  const { slug, ctx, t, msgs, base } = await pageContext(params);
  if (!can(ctx, "patients.read")) return <NoPermission text={t("state.noPermission")} />;
  const { q } = await searchParams;
  const patients = await listPatients(ctx, q?.slice(0, 100));
  return (
    <>
      <PageHeader title={t("nav.patients")} />
      <form className="mb-4 flex max-w-md gap-2" role="search">
        <input name="q" defaultValue={q} placeholder={t("common.search")} className="input" />
        <button className="btn-secondary">{t("common.search")}</button>
      </form>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          {patients.length === 0 ? <EmptyState text={t("state.empty")} /> : (
            <table className="table">
              <thead><tr><th>{t("common.name")}</th><th>{t("common.email")}</th><th>{t("common.phone")}</th></tr></thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id}>
                    <td><Link className="btn-link" href={`${base}/patients/${p.id}`}>{p.fullName}</Link></td>
                    <td>{p.email ?? "—"}</td><td>{p.phone ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        {can(ctx, "patients.manage") && (
          <Card title={t("patients.new")}>
            <ActionForm action={createPatientAction.bind(null, slug)} messages={msgs}>
              <PatientFields t={t} />
              <SubmitButton>{t("common.create")}</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
