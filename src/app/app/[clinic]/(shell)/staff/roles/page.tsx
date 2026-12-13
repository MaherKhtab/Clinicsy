import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { button, field } from "@/components/ui/button";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createRoleAction, deleteRoleAction, updateRoleAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { listStaff } from "@/modules/memberships/service";
import { listRoles } from "@/modules/rbac/roles";
import { PERMISSIONS, type Permission } from "@/modules/rbac/permissions";
import { ptFormat } from "@/features/clinic-patients/format";
import { PERM_GROUPS, permGroup } from "@/features/clinic-manage/compute";
import { teamLinks } from "@/features/clinic-manage/team-links";
import { MgHeader, Pill, shell } from "@/features/clinic-manage/ui";

const SYSTEM = ["owner", "admin", "receptionist", "doctor"] as const;

/** Roles and what they may do, grouped by area; clinic roles editable by members who manage settings. */
export default async function RolesPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, t, msgs, base }, tm, locale] = await Promise.all([pageContext(params), getTranslations("mg"), getLocale()]);
  if (!can(ctx, "staff.invite")) return <NoPermission text={t("state.noPermission")} />;
  const f = ptFormat(locale, ctx.clinic.timezone);
  const [roles, { members }] = await Promise.all([listRoles(ctx), listStaff(ctx)]);
  const design = can(ctx, "settings.manage");
  const roleName = (r: { key: string; name: string; isSystem: boolean }) => (r.isSystem && (SYSTEM as readonly string[]).includes(r.key) ? tm(`team.roles.names.${r.key}`) : r.name);
  const permName = (p: Permission) => t(`perm.${p}` as DictKey);
  const mine = PERMISSIONS.filter((p) => ctx.permissions.has(p));
  const boxes = (checked: readonly Permission[], id: string) => (
    <div className="grid gap-4 @min-[36rem]:grid-cols-2">
      {PERM_GROUPS.map((g) => {
        const list = mine.filter((p) => permGroup(p) === g);
        return list.length > 0 && (
          <fieldset key={g}>
            <legend className="mb-1.5 text-sm font-medium text-muted">{tm(`team.roles.groups.${g}`)}</legend>
            {list.map((p) => (
              <label key={p} htmlFor={`${id}-${p}`} className="flex min-h-10 cursor-pointer items-center gap-2.5">
                <input id={`${id}-${p}`} type="checkbox" name="permissions[]" value={p} defaultChecked={checked.includes(p)} className="size-4 accent-[var(--primary)]" />{permName(p)}
              </label>
            ))}
          </fieldset>
        );
      })}
    </div>
  );

  return (
    <div className="@container text-ink" data-testid="mg-roles">
      <MgHeader title={tm("team.roles.title")} lead={tm("team.roles.lead")} links={teamLinks(ctx, base, tm, "roles")} />
      {!design && <p className="mt-4 rounded-2xl bg-sky/50 px-5 py-3">{tm("team.roles.onlyManager")}</p>}
      <ul className="mt-6 grid gap-4 @min-[56rem]:grid-cols-2">
        {roles.map((r) => {
          const n = members.filter((m) => m.roleKey === r.key).length;
          return (
            <li key={r.id} className={shell}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold"><bdi>{roleName(r)}</bdi></h2>
                <Pill tone={r.isSystem ? "info" : "muted"}>{r.isSystem ? tm("team.roles.system") : tm("team.roles.custom")}</Pill>
              </div>
              <p className="mt-1 text-sm text-muted">{tm("team.roles.members", { n })} · {tm("team.roles.perms", { n: f.n(r.permissions.length), total: f.n(PERMISSIONS.length) })}</p>
              {r.isSystem || !design ? (
                <div className="mt-4 grid gap-3">
                  {PERM_GROUPS.map((g) => {
                    const list = r.permissions.filter((p) => permGroup(p) === g);
                    return list.length > 0 && (
                      <div key={g}>
                        <h3 className="mb-1.5 text-sm font-medium text-muted">{tm(`team.roles.groups.${g}`)}</h3>
                        <ul className="flex flex-wrap gap-1.5">{list.map((p) => <li key={p} className="rounded-full bg-sky/60 px-3 py-1 text-sm">{permName(p)}</li>)}</ul>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-4 grid gap-3">
                  <ActionForm action={updateRoleAction.bind(null, slug, r.id)} messages={msgs} className="grid gap-4">
                    <div className="grid gap-1.5"><label htmlFor={`name-${r.id}`}>{tm("team.roles.name")}</label><input id={`name-${r.id}`} name="name" required minLength={2} maxLength={60} defaultValue={r.name} className={field} /></div>
                    {boxes(r.permissions, r.id)}
                    <SubmitButton className={button("primary", "justify-self-start rounded-full")}>{tm("c.saveChanges")}</SubmitButton>
                  </ActionForm>
                  <ActionForm action={deleteRoleAction.bind(null, slug, r.id)} messages={msgs} confirm={tm("team.roles.deleteConfirm")} className="">
                    <SubmitButton className={button("danger", "rounded-full")}>{tm("team.roles.delete")}</SubmitButton>
                  </ActionForm>
                </div>
              )}
            </li>
          );
        })}
        {design && (
          <li className={cn(shell, "border-2 border-dashed border-field shadow-none")}>
            <h2 className="mb-4 text-lg font-semibold">{tm("team.roles.newRole")}</h2>
            <ActionForm action={createRoleAction.bind(null, slug)} messages={msgs} resetOnSuccess className="grid gap-4">
              <div className="grid gap-1.5"><label htmlFor="new-role">{tm("team.roles.name")}</label><input id="new-role" name="name" required minLength={2} maxLength={60} className={field} /></div>
              {boxes([], "new")}
              <SubmitButton className={button("primary", "justify-self-start rounded-full")}>{tm("team.roles.create")}</SubmitButton>
            </ActionForm>
          </li>
        )}
      </ul>
    </div>
  );
}
