import { MailPlus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { button, field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { memberRoleAction, memberStatusAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { listStaff } from "@/modules/memberships/service";
import { listDoctors } from "@/modules/doctors/service";
import { listBranches } from "@/modules/branches/service";
import { listRoles } from "@/modules/rbac/roles";
import { ptFormat } from "@/features/clinic-patients/format";
import { pickView } from "@/features/clinic-manage/compute";
import { teamLinks } from "@/features/clinic-manage/team-links";
import { Avatar, MgHeader, Pill, Tabs, shell } from "@/features/clinic-manage/ui";

type Search = Record<string, string | string[] | undefined>;
const VIEWS = ["all", "active", "disabled"] as const;
const SYSTEM = ["owner", "admin", "receptionist", "doctor"] as const;

/** The clinic team: role (changeable in place), branches, linked doctor file and account state (real backend). */
export default async function EmployeesPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ slug, ctx, t, msgs, base }, sp, tm, locale] = await Promise.all([pageContext(params), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "staff.invite")) return <NoPermission text={t("state.noPermission")} />;
  const f = ptFormat(locale, ctx.clinic.timezone);
  const view = pickView(sp, VIEWS, "all");
  const [{ members }, doctors, branches, roles] = await Promise.all([listStaff(ctx), listDoctors(ctx), listBranches(ctx), listRoles(ctx)]);
  const roleName = (r: { key: string; name: string; isSystem: boolean }) => (r.isSystem && (SYSTEM as readonly string[]).includes(r.key) ? tm(`team.roles.names.${r.key}`) : r.name);
  // Only roles the member may grant (the server enforces the same rule).
  const grantable = roles.filter((r) => r.key !== "owner" && r.permissions.every((p) => ctx.permissions.has(p)));
  const counts = { all: members.length, active: members.filter((m) => m.status === "active").length, disabled: members.filter((m) => m.status !== "active").length };
  const shown = members.filter((m) => view === "all" || (view === "active" ? m.status === "active" : m.status !== "active"))
    .sort((a, b) => (a.roleKey === "owner" ? -1 : b.roleKey === "owner" ? 1 : a.fullName.localeCompare(b.fullName, locale)));
  const cell = "min-w-0 @min-[52rem]:table-cell @min-[52rem]:border-t @min-[52rem]:border-line/50 @min-[52rem]:py-3 @min-[52rem]:pe-4 @min-[52rem]:align-middle";

  return (
    <div className="@container text-ink" data-testid="mg-staff">
      <MgHeader title={tm("team.employees.title")} lead={tm("team.employees.lead")} links={teamLinks(ctx, base, tm, "employees")} action={{ href: `${base}/staff/invitations`, text: tm("team.employees.invite"), icon: MailPlus }} />
      <section aria-labelledby="found" className={cn(shell, "mt-6")}>
        <Tabs label={tm("team.employees.view.label")} items={VIEWS.map((v) => ({ href: v === "all" ? `${base}/staff` : `${base}/staff?view=${v}`, text: tm(`team.employees.view.${v}`), n: f.n(counts[v]), on: view === v }))} />
        <h2 id="found" aria-live="polite" className="mt-5 mb-3 text-lg font-semibold">{tm("team.employees.found", { n: f.n(shown.length) })}</h2>
        {shown.length === 0 ? <Empty>{tm("team.employees.empty")}</Empty> : (
          <table className="block w-full @min-[52rem]:table">
            <thead className="sr-only @min-[52rem]:not-sr-only @min-[52rem]:table-header-group">
              <tr>{(["member", "role", "branches", "doctor", "state"] as const).map((c) => <th key={c} scope="col" className="pe-4 pb-2 text-start text-sm font-normal text-muted">{tm(`team.employees.col.${c}`)}</th>)}</tr>
            </thead>
            <tbody className="block @min-[52rem]:table-row-group">
              {shown.map((m) => {
                const editable = m.roleKey !== "owner" && m.userId !== ctx.userId;
                const current = roles.find((r) => r.key === m.roleKey);
                const linked = doctors.find((d) => d.id === m.doctorId);
                const where = m.branchIds?.length ? f.list(m.branchIds.map((id) => branches.find((b) => b.id === id)?.name).filter((x): x is string => Boolean(x))) : tm("c.allBranches");
                return (
                  <tr key={m.id} className="grid gap-2 border-t border-line/50 py-4 @min-[52rem]:table-row @min-[52rem]:border-0">
                    <th scope="row" className={cn(cell, "text-start font-normal")}>
                      <span className="flex items-center gap-3">
                        <Avatar name={m.fullName} />
                        <span className="min-w-0">
                          <bdi className="block font-medium">{m.fullName}{m.userId === ctx.userId && <span className="ms-2 text-sm text-muted">({tm("team.employees.you")})</span>}</bdi>
                          <bdi dir="ltr" className="block truncate text-sm text-muted rtl:text-end">{m.email}</bdi>
                        </span>
                      </span>
                    </th>
                    <td className={cell}>
                      {editable ? (
                        <ActionForm action={memberRoleAction.bind(null, slug, m.id)} messages={msgs} className="flex max-w-xs gap-2">
                          <select name="role" aria-label={tm("team.employees.changeRole")} defaultValue={current ? (current.isSystem ? current.key : current.id) : ""} className={cn(field, "select-arrow h-10")}>
                            {grantable.map((r) => <option key={r.id} value={r.isSystem ? r.key : r.id}>{roleName(r)}</option>)}
                          </select>
                          <SubmitButton className={button("quiet", "h-10 min-h-10 rounded-full px-4")}>{tm("c.save")}</SubmitButton>
                        </ActionForm>
                      ) : <span>{current ? roleName(current) : m.roleKey} <span className="text-sm text-muted">· {tm("team.employees.fixed")}</span></span>}
                    </td>
                    <td className={cn(cell, "text-sm @min-[52rem]:text-base")}><span className="text-muted @min-[52rem]:hidden">{tm("team.employees.col.branches")}: </span>{where}</td>
                    <td className={cn(cell, "text-sm @min-[52rem]:text-base")}>{linked ? <a href={`${base}/doctors/${linked.id}`} className="text-primary underline-offset-4 hover:underline"><bdi>{linked.displayName}</bdi></a> : <span className="text-muted">{tm("c.none")}</span>}</td>
                    <td className={cell}>
                      <span className="flex flex-wrap items-center gap-2">
                        <Pill tone={m.status === "active" ? "good" : "muted"}>{m.status === "active" ? tm("c.active") : tm("c.disabled")}</Pill>
                        {editable && (
                          <ActionForm action={memberStatusAction.bind(null, slug, m.id, m.status === "active" ? "disabled" : "active")} messages={msgs} className="">
                            <SubmitButton className={button("quiet", "h-10 min-h-10 rounded-full px-4 text-sm")}>{m.status === "active" ? tm("c.deactivate") : tm("c.activate")}</SubmitButton>
                          </ActionForm>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
