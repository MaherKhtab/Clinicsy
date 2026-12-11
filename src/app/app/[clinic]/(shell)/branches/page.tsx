import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, EmptyState, Field, NoPermission, PageHeader } from "@/components/ui";
import { HoursGrid } from "@/components/hours-grid";
import { can } from "@/modules/rbac/policy";
import { getWeeklyHours, listBranches, listExceptions } from "@/modules/branches/service";
import { listDoctors } from "@/modules/doctors/service";
import { formatLocal } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createBranchAction, createExceptionAction, deleteExceptionAction, hoursAction, toggleBranchAction, updateBranchAction } from "@/app/app/[clinic]/actions";

type B = Awaited<ReturnType<typeof listBranches>>[number];

function BranchFields({ t, b, tz }: { t: (k: DictKey) => string; b?: B; tz: string }) {
  return (
    <>
      <Field label={t("common.name")} name="name"><input name="name" required defaultValue={b?.name} className="input" /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("common.address")} name="address"><input name="address" defaultValue={b?.address ?? ""} className="input" /></Field>
        <Field label={t("common.city")} name="city"><input name="city" defaultValue={b?.city ?? ""} className="input" /></Field>
        <Field label={t("common.phone")} name="phone"><input name="phone" defaultValue={b?.phone ?? ""} className="input" /></Field>
      </div>
      <Field label={t("common.timezone")} name="timezone"><input name="timezone" required defaultValue={b?.timezone ?? tz} className="input" dir="ltr" /></Field>
    </>
  );
}

export default async function BranchesPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, i18n, msgs } = await pageContext(params);
  if (!can(ctx, "branches.manage")) return <NoPermission text={t("state.noPermission")} />;
  const [branches, exceptions, doctors] = await Promise.all([listBranches(ctx), listExceptions(ctx), listDoctors(ctx)]);
  const hours = await Promise.all(branches.map((b) => getWeeklyHours(ctx, b.id, null)));
  const tz = ctx.clinic.timezone;
  return (
    <>
      <PageHeader title={t("nav.branches")} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {branches.length === 0 && <EmptyState text={t("state.empty")} />}
          {branches.map((b, i) => (
            <Card key={b.id}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-medium">{b.name}</h2>
                <div className="flex items-center gap-2">
                  <Badge tone={b.isActive ? "green" : "slate"}>{t(b.isActive ? "common.active" : "common.inactive")}</Badge>
                  <ActionForm action={toggleBranchAction.bind(null, slug, b.id, !b.isActive)} messages={msgs} className="">
                    <SubmitButton className="btn-secondary">{t(b.isActive ? "common.deactivate" : "common.activate")}</SubmitButton>
                  </ActionForm>
                </div>
              </div>
              <details>
                <summary className="cursor-pointer text-sm text-teal-700">{t("common.edit")}</summary>
                <ActionForm action={updateBranchAction.bind(null, slug, b.id)} messages={msgs} className="mt-3 space-y-3">
                  <BranchFields t={t} b={b} tz={tz} />
                  <SubmitButton>{t("common.save")}</SubmitButton>
                </ActionForm>
              </details>
              <h3 className="mt-4 mb-2 font-medium">{t("branches.hours")}</h3>
              <ActionForm action={hoursAction.bind(null, slug, b.id, null)} messages={msgs}>
                <HoursGrid rows={hours[i] ?? []} t={t} />
                <SubmitButton>{t("common.save")}</SubmitButton>
              </ActionForm>
            </Card>
          ))}
          <Card title={t("branches.exceptions")}>
            {exceptions.length === 0 ? <EmptyState text={t("state.empty")} /> : (
              <ul className="mb-4 space-y-2 text-sm">
                {exceptions.map((e) => (
                  <li key={e.id} className="flex items-center justify-between">
                    <span>
                      {formatLocal(e.startsAt, tz, i18n.intl)} → {formatLocal(e.endsAt, tz, i18n.intl)} ·{" "}
                      {branches.find((b) => b.id === e.branchId)?.name ?? "*"} · {doctors.find((d) => d.id === e.doctorId)?.displayName ?? "*"}
                      {e.reason ? ` · ${e.reason}` : ""}
                    </span>
                    <ActionForm action={deleteExceptionAction.bind(null, slug, e.id)} messages={msgs} className="">
                      <SubmitButton className="btn-danger">{t("common.delete")}</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={createExceptionAction.bind(null, slug)} messages={msgs} resetOnSuccess>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("appt.branch")} name="branchId">
                  <select name="branchId" className="input"><option value="">*</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                </Field>
                <Field label={t("appt.doctor")} name="doctorId">
                  <select name="doctorId" className="input"><option value="">*</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.displayName}</option>)}</select>
                </Field>
                <Field label={t("branches.from")} name="fromDate">
                  <div className="flex gap-1"><input type="date" name="fromDate" required className="input" /><input type="time" name="fromTime" className="input" /></div>
                </Field>
                <Field label={t("branches.to")} name="toDate">
                  <div className="flex gap-1"><input type="date" name="toDate" required className="input" /><input type="time" name="toTime" className="input" /></div>
                </Field>
              </div>
              <Field label={t("appt.reason")} name="reason"><input name="reason" maxLength={200} className="input" /></Field>
              <SubmitButton>{t("branches.addException")}</SubmitButton>
            </ActionForm>
          </Card>
        </div>
        <Card title={t("branches.new")}>
          <ActionForm action={createBranchAction.bind(null, slug)} messages={msgs} resetOnSuccess>
            <BranchFields t={t} tz={tz} />
            <SubmitButton>{t("common.create")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
