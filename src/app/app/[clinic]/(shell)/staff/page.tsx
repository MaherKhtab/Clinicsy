import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Field, NoPermission, PageHeader } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { listStaff } from "@/modules/memberships/service";
import { listDoctors } from "@/modules/doctors/service";
import { listBranches } from "@/modules/branches/service";
import { listRoles } from "@/modules/rbac/roles";
import { PERMISSIONS, type Permission } from "@/modules/rbac/permissions";
import { formatLocal } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "@/app/app/[clinic]/_page";
import {
  createRoleAction, deleteRoleAction, inviteAction, memberRoleAction, memberStatusAction, revokeInviteAction, updateRoleAction,
} from "@/app/app/[clinic]/actions";

export default async function StaffPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, i18n, msgs } = await pageContext(params);
  if (!can(ctx, "staff.invite")) return <NoPermission text={t("state.noPermission")} />;
  const [{ members, invitations }, doctors, branches, roles] = await Promise.all([listStaff(ctx), listDoctors(ctx), listBranches(ctx), listRoles(ctx)]);
  const now = Date.now();
  const pending = invitations.filter((i) => !i.acceptedAt && !i.revokedAt && i.expiresAt.getTime() > now);
  const canDesignRoles = can(ctx, "settings.manage");
  const roleLabel = (r: { key: string; name: string; isSystem: boolean }) => (r.isSystem ? t(`role.${r.key}` as DictKey) : r.name);
  // Only offer roles the current member may grant (server enforces the same rule).
  const grantable = roles.filter((r) => r.key !== "owner" && r.permissions.every((p) => ctx.permissions.has(p)));
  const roleOptions = (
    <>
      {grantable.map((r) => <option key={r.id} value={r.isSystem ? r.key : r.id}>{roleLabel(r)}</option>)}
    </>
  );
  const permBoxes = (checked: readonly Permission[]) => (
    <div className="grid gap-1 sm:grid-cols-2">
      {PERMISSIONS.filter((p) => ctx.permissions.has(p)).map((p) => (
        <label key={p} className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="permissions[]" value={p} defaultChecked={checked.includes(p)} /> {t(`perm.${p}` as DictKey)}
        </label>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title={t("nav.staff")} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title={t("staff.members")}>
            <table className="table">
              <thead><tr><th>{t("common.name")}</th><th>{t("staff.role")}</th><th>{t("common.status")}</th><th></th></tr></thead>
              <tbody>
                {members.map((m) => {
                  const editable = m.roleKey !== "owner" && m.userId !== ctx.userId;
                  const current = roles.find((r) => r.key === m.roleKey);
                  return (
                    <tr key={m.id}>
                      <td>{m.fullName}<div className="text-xs text-slate-500">{m.email}</div></td>
                      <td>
                        {editable ? (
                          <ActionForm action={memberRoleAction.bind(null, slug, m.id)} messages={msgs} className="flex gap-1">
                            <select name="role" defaultValue={current ? (current.isSystem ? current.key : current.id) : ""} className="input" aria-label={t("staff.changeRole")}>{roleOptions}</select>
                            <SubmitButton className="btn-secondary">{t("common.save")}</SubmitButton>
                          </ActionForm>
                        ) : current ? roleLabel(current) : m.roleKey}
                      </td>
                      <td><Badge tone={m.status === "active" ? "green" : "slate"}>{t(m.status === "active" ? "common.active" : "common.inactive")}</Badge></td>
                      <td>
                        {editable && (
                          <ActionForm action={memberStatusAction.bind(null, slug, m.id, m.status === "active" ? "disabled" : "active")} messages={msgs} className="">
                            <SubmitButton className="btn-secondary">{t(m.status === "active" ? "common.deactivate" : "common.activate")}</SubmitButton>
                          </ActionForm>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <Card title={t("staff.pending")}>
            {pending.length === 0 ? <p className="text-sm text-slate-600">{t("state.empty")}</p> : (
              <ul className="space-y-2 text-sm">
                {pending.map((i) => (
                  <li key={i.id} className="flex items-center justify-between">
                    <span>{i.email} · {roleLabel(roles.find((r) => r.key === i.roleKey) ?? { key: i.roleKey, name: i.roleKey, isSystem: true })} · {formatLocal(i.expiresAt, ctx.clinic.timezone, i18n.intl)}</span>
                    <ActionForm action={revokeInviteAction.bind(null, slug, i.id)} messages={msgs} className="">
                      <SubmitButton className="btn-danger">{t("staff.revoke")}</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {canDesignRoles && (
            <Card title={t("staff.roles")}>
              <div className="space-y-3" data-testid="roles">
                {roles.map((r) => (
                  <details key={r.id} className="rounded border border-slate-200 p-3">
                    <summary className="cursor-pointer font-medium">
                      {roleLabel(r)} {r.isSystem && <Badge>{t("staff.systemRole")}</Badge>}
                      <span className="ms-2 text-xs text-slate-500">{r.permissions.length} / {PERMISSIONS.length}</span>
                    </summary>
                    {r.isSystem ? (
                      <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">{r.permissions.map((p) => <li key={p}>✓ {t(`perm.${p}` as DictKey)}</li>)}</ul>
                    ) : (
                      <div className="mt-3 space-y-3">
                        <ActionForm action={updateRoleAction.bind(null, slug, r.id)} messages={msgs}>
                          <Field label={t("common.name")} name="name"><input name="name" required defaultValue={r.name} className="input" /></Field>
                          {permBoxes(r.permissions)}
                          <SubmitButton>{t("common.save")}</SubmitButton>
                        </ActionForm>
                        <ActionForm action={deleteRoleAction.bind(null, slug, r.id)} messages={msgs} confirm={t("common.delete")}>
                          <SubmitButton className="btn-danger">{t("common.delete")}</SubmitButton>
                        </ActionForm>
                      </div>
                    )}
                  </details>
                ))}
                <details className="rounded border border-dashed border-slate-300 p-3">
                  <summary className="cursor-pointer font-medium text-teal-700">{t("staff.newRole")}</summary>
                  <ActionForm action={createRoleAction.bind(null, slug)} messages={msgs} resetOnSuccess className="mt-3 space-y-3">
                    <Field label={t("common.name")} name="name"><input name="name" required minLength={2} maxLength={60} className="input" /></Field>
                    <p className="text-sm font-medium">{t("staff.permissions")}</p>
                    {permBoxes([])}
                    <SubmitButton>{t("common.create")}</SubmitButton>
                  </ActionForm>
                </details>
              </div>
            </Card>
          )}
        </div>

        <Card title={t("staff.invite")}>
          <ActionForm action={inviteAction.bind(null, slug)} messages={msgs} resetOnSuccess>
            <input type="hidden" name="locale" value={i18n.locale} />
            <Field label={t("common.email")} name="email"><input name="email" type="email" required className="input" /></Field>
            <Field label={t("staff.role")} name="roleKey">
              <select name="roleKey" className="input">{roleOptions}</select>
            </Field>
            <Field label={t("staff.linkDoctor")} name="doctorId">
              <select name="doctorId" className="input"><option value="">—</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.displayName}</option>)}</select>
            </Field>
            {branches.length > 1 && (
              <fieldset>
                <legend className="mb-1 text-sm font-medium">{t("nav.branches")}</legend>
                {branches.map((b) => (
                  <label key={b.id} className="me-3 inline-flex items-center gap-1 text-sm"><input type="checkbox" name="branchIds[]" value={b.id} /> {b.name}</label>
                ))}
              </fieldset>
            )}
            <SubmitButton>{t("staff.invite")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
