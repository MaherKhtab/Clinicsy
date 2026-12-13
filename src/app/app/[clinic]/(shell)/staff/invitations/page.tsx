import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { button, field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { inviteAction, revokeInviteAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { listStaff } from "@/modules/memberships/service";
import { listDoctors } from "@/modules/doctors/service";
import { listBranches } from "@/modules/branches/service";
import { listRoles } from "@/modules/rbac/roles";
import { ptFormat } from "@/features/clinic-patients/format";
import { inviteState } from "@/features/clinic-manage/compute";
import { teamLinks } from "@/features/clinic-manage/team-links";
import { MgHeader, Panel, Pill, hint, label } from "@/features/clinic-manage/ui";

const SYSTEM = ["owner", "admin", "receptionist", "doctor"] as const;
const TONE = { pending: "info", accepted: "good", expired: "muted", revoked: "muted" } as const;

/** Invite a member by email (inviteAction) and follow the sent invitations; pending ones can be revoked. */
export default async function InvitationsPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, t, i18n, msgs, base }, tm, locale] = await Promise.all([pageContext(params), getTranslations("mg"), getLocale()]);
  if (!can(ctx, "staff.invite")) return <NoPermission text={t("state.noPermission")} />;
  const f = ptFormat(locale, ctx.clinic.timezone);
  const now = new Date();
  const [{ invitations }, doctors, branches, roles] = await Promise.all([listStaff(ctx), listDoctors(ctx), listBranches(ctx, { activeOnly: true }), listRoles(ctx)]);
  const roleName = (key: string) => {
    const r = roles.find((x) => x.key === key);
    return r && r.isSystem && (SYSTEM as readonly string[]).includes(r.key) ? tm(`team.roles.names.${r.key}`) : r?.name ?? key;
  };
  const grantable = roles.filter((r) => r.key !== "owner" && r.permissions.every((p) => ctx.permissions.has(p)));

  return (
    <div className="@container text-ink" data-testid="mg-invitations">
      <MgHeader title={tm("team.invitations.title")} lead={tm("team.invitations.lead")} links={teamLinks(ctx, base, tm, "invitations")} />
      <div className="mt-6 grid items-start gap-4 @min-[56rem]:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel id="invite" title={tm("team.invitations.form")}>
          <ActionForm action={inviteAction.bind(null, slug)} messages={msgs} resetOnSuccess className="grid gap-4">
            <input type="hidden" name="locale" value={i18n.locale} />
            <div className={label}><label htmlFor="inv-email">{tm("team.invitations.email")}</label><input id="inv-email" name="email" type="email" dir="ltr" required maxLength={254} className={cn(field, "rtl:text-end")} /></div>
            <div className={label}>
              <label htmlFor="inv-role">{tm("team.invitations.role")}</label>
              <select id="inv-role" name="roleKey" className={cn(field, "select-arrow")}>
                {grantable.map((r) => <option key={r.id} value={r.isSystem ? r.key : r.id}>{r.isSystem && (SYSTEM as readonly string[]).includes(r.key) ? tm(`team.roles.names.${r.key}`) : r.name}</option>)}
              </select>
            </div>
            <div className={label}>
              <label htmlFor="inv-doctor">{tm("team.invitations.doctor")}</label>
              <select id="inv-doctor" name="doctorId" className={cn(field, "select-arrow")}>
                <option value="">{tm("team.invitations.noDoctor")}</option>
                {doctors.filter((d) => d.isActive).map((d) => <option key={d.id} value={d.id}>{d.displayName}</option>)}
              </select>
            </div>
            {branches.length > 1 && (
              <fieldset>
                <legend className="mb-1.5">{tm("team.invitations.branches")}</legend>
                <div className="flex flex-wrap gap-2">
                  {branches.map((b) => (
                    <label key={b.id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-field px-4 has-checked:border-primary has-checked:bg-sky/60">
                      <input type="checkbox" name="branchIds[]" value={b.id} className="size-4 accent-[var(--primary)]" /><bdi>{b.name}</bdi>
                    </label>
                  ))}
                </div>
                <p className={cn(hint, "mt-1.5")}>{tm("team.invitations.branchesHint")}</p>
              </fieldset>
            )}
            <SubmitButton className={button("primary", "rounded-full")}>{tm("team.invitations.send")}</SubmitButton>
          </ActionForm>
        </Panel>
        <Panel id="sent" title={tm("team.invitations.list")}>
          {invitations.length === 0 ? <p className="text-muted">{tm("team.invitations.empty")}</p> : (
            <ul>
              {invitations.map((i) => {
                const state = inviteState(i, now);
                return (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line/50 py-3 first:border-0 first:pt-0">
                    <span className="min-w-0">
                      <bdi dir="ltr" className="block truncate font-medium">{i.email}</bdi>
                      <span className="block text-sm text-muted">{roleName(i.roleKey)} · {state === "expired" ? tm("team.invitations.expired", { date: f.day(i.expiresAt, now) }) : tm("team.invitations.expires", { date: f.day(i.expiresAt, now) })}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Pill tone={TONE[state]}>{tm(`team.invitations.state.${state}`)}</Pill>
                      {state === "pending" && (
                        <ActionForm action={revokeInviteAction.bind(null, slug, i.id)} messages={msgs} className="">
                          <SubmitButton className={button("quiet", "h-10 min-h-10 rounded-full px-4 text-sm")}>{tm("team.invitations.revoke")}</SubmitButton>
                        </ActionForm>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
