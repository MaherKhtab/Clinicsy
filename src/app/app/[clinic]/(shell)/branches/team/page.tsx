import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { localDate, weekdayOf } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can } from "@/modules/rbac/policy";
import { listDoctors } from "@/modules/doctors/service";
import { listStaff } from "@/modules/memberships/service";
import { listBranches, listWorkingHours } from "@/modules/branches/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { doctorBranchIds, doctorShift } from "@/features/clinic-manage/compute";
import { branchLinks } from "@/features/clinic-manage/section-links";
import { Avatar, MgHeader, Panel, Pill } from "@/features/clinic-manage/ui";

/** Who works at each branch: its doctors with today's shift there, and the employees allowed there (real backend). */
export default async function BranchTeamPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ ctx, t, base }, tm, locale] = await Promise.all([pageContext(params), getTranslations("mg"), getLocale()]);
  if (!can(ctx, "branches.manage")) return <NoPermission text={t("state.noPermission")} />;
  const showStaff = can(ctx, "staff.invite");
  const [branches, doctors, hours, staff] = await Promise.all([listBranches(ctx, { activeOnly: true }), listDoctors(ctx), listWorkingHours(ctx), showStaff ? listStaff(ctx) : Promise.resolve(null)]);
  const f = ptFormat(locale, ctx.clinic.timezone);
  const now = new Date();
  const activeDoctors = doctors.filter((d) => d.isActive);
  return (
    <div className="@container text-ink" data-testid="mg-branch-team">
      <MgHeader title={tm("br.teamPage.title")} lead={tm("br.teamPage.lead")} links={branchLinks(base, tm, "team")} />
      {!showStaff && <p className="mt-4 text-sm text-muted">{tm("br.teamPage.noStaffPerm")}</p>}
      {branches.length === 0 ? <div className="mt-6 rounded-[20px] bg-paper p-6"><Empty>{tm("br.empty")}</Empty></div> : (
        <div className="mt-6 grid items-start gap-4 @min-[52rem]:grid-cols-2">
          {branches.map((b) => {
            const wd = weekdayOf(localDate(now, b.timezone));
            const here = activeDoctors.filter((d) => doctorBranchIds(hours, d.id).ids.includes(b.id));
            const members = staff?.members.filter((m) => m.status === "active" && !m.doctorId && (!m.branchIds?.length || m.branchIds.includes(b.id))) ?? [];
            return (
              <Panel key={b.id} id={`t-${b.id}`} title={<Link href={`${base}/branches/${b.id}`} className="underline-offset-4 hover:underline"><bdi>{b.name}</bdi></Link>} aside={<span className="text-sm text-muted">{tm("br.doctors")}: {f.n(here.length)}</span>}>
                {here.length === 0 ? <p className="text-muted">{tm("br.noDoctors")}</p> : (
                  <ul className="grid gap-3">
                    {here.map((d) => {
                      const s = doctorShift(hours, d.id, b.id, wd);
                      return (
                        <li key={d.id} className="flex items-center gap-3">
                          <Avatar name={d.displayName} />
                          <span className="min-w-0 flex-1">
                            <bdi className="block truncate font-medium">{d.title ? `${d.title} ${d.displayName}` : d.displayName}</bdi>
                            <span className="block truncate text-sm text-muted">{d.specialty ?? tm("c.none")}</span>
                          </span>
                          {s ? <Pill tone="info"><span className="tabular-nums" dir="ltr">{s[0]}–{s[1]}</span></Pill> : <Pill tone="muted">{tm("br.teamPage.off")}</Pill>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {staff && (
                  <div className="mt-4 border-t border-line/50 pt-3">
                    <h3 className="text-sm text-muted">{tm("br.staffHere")}</h3>
                    {members.length === 0 ? <p className="mt-1 text-sm">{tm("br.noStaff")}</p> : (
                      <p className="mt-1">{f.list(members.map((m) => m.fullName))}</p>
                    )}
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
