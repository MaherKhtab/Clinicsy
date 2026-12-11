import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, EmptyState, Field, NoPermission, PageHeader } from "@/components/ui";
import { HoursGrid } from "@/components/hours-grid";
import { can } from "@/modules/rbac/policy";
import { listDoctors } from "@/modules/doctors/service";
import { listServices } from "@/modules/services/service";
import { getWeeklyHours, listBranches } from "@/modules/branches/service";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createDoctorAction, hoursAction, toggleDoctorAction, updateDoctorAction } from "@/app/app/[clinic]/actions";

type D = Awaited<ReturnType<typeof listDoctors>>[number];

function DoctorFields({ t, services, d }: { t: (k: DictKey) => string; services: { id: string; name: string }[]; d?: D }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("common.name")} name="displayName"><input name="displayName" required defaultValue={d?.displayName} className="input" /></Field>
        <Field label={t("doctors.title")} name="title"><input name="title" defaultValue={d?.title ?? ""} className="input" /></Field>
        <Field label={t("doctors.specialty")} name="specialty"><input name="specialty" defaultValue={d?.specialty ?? ""} className="input" /></Field>
        <Field label={t("common.email")} name="email"><input name="email" type="email" defaultValue={d?.email ?? ""} className="input" /></Field>
      </div>
      <Field label={t("doctors.photo")} name="photoUrl"><input name="photoUrl" type="url" pattern="https://.*" defaultValue={d?.photoUrl ?? ""} className="input" /></Field>
      <Field label={t("doctors.bio")} name="bio"><textarea name="bio" maxLength={2000} defaultValue={d?.bio ?? ""} className="input" /></Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t("doctors.services")}</legend>
        {services.map((s) => (
          <label key={s.id} className="me-4 inline-flex items-center gap-2 text-sm">
            <input type="checkbox" name="serviceIds[]" value={s.id} defaultChecked={d ? d.serviceIds.includes(s.id) : true} /> {s.name}
          </label>
        ))}
      </fieldset>
    </>
  );
}

export default async function DoctorsPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, msgs } = await pageContext(params);
  if (!can(ctx, "doctors.manage")) return <NoPermission text={t("state.noPermission")} />;
  const [doctors, services, branches] = await Promise.all([listDoctors(ctx), listServices(ctx), listBranches(ctx, { activeOnly: true })]);
  const svc = services.filter((s) => s.isActive).map((s) => ({ id: s.id, name: s.name }));
  const schedules = await Promise.all(doctors.flatMap((d) => branches.map(async (b) => ({ d: d.id, b: b.id, rows: await getWeeklyHours(ctx, b.id, d.id) }))));

  return (
    <>
      <PageHeader title={t("nav.doctors")} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {doctors.length === 0 && <EmptyState text={t("state.empty")} />}
          {doctors.map((d) => (
            <Card key={d.id}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-lg font-medium">{d.title ? `${d.title} ` : ""}{d.displayName}</h2>
                <div className="flex items-center gap-2">
                  <Badge tone={d.isActive ? "green" : "slate"}>{t(d.isActive ? "common.active" : "common.inactive")}</Badge>
                  <ActionForm action={toggleDoctorAction.bind(null, slug, d.id, !d.isActive)} messages={msgs} className="">
                    <SubmitButton className="btn-secondary">{t(d.isActive ? "common.deactivate" : "common.activate")}</SubmitButton>
                  </ActionForm>
                </div>
              </div>
              <details>
                <summary className="cursor-pointer text-sm text-teal-700">{t("common.edit")}</summary>
                <ActionForm action={updateDoctorAction.bind(null, slug, d.id)} messages={msgs} className="mt-3 space-y-3">
                  <DoctorFields t={t} services={svc} d={d} />
                  <SubmitButton>{t("common.save")}</SubmitButton>
                </ActionForm>
              </details>
              {branches.map((b) => (
                <details key={b.id} className="mt-2">
                  <summary className="cursor-pointer text-sm text-teal-700">{t("doctors.schedule")} · {b.name}</summary>
                  <ActionForm action={hoursAction.bind(null, slug, b.id, d.id)} messages={msgs} className="mt-3 space-y-3">
                    <HoursGrid rows={schedules.find((s) => s.d === d.id && s.b === b.id)?.rows ?? []} t={t} />
                    <SubmitButton>{t("common.save")}</SubmitButton>
                  </ActionForm>
                </details>
              ))}
            </Card>
          ))}
        </div>
        <Card title={t("doctors.new")}>
          <ActionForm action={createDoctorAction.bind(null, slug)} messages={msgs} resetOnSuccess>
            <DoctorFields t={t} services={svc} />
            <SubmitButton>{t("common.create")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
