import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { updateDoctorAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { listDoctors } from "@/modules/doctors/service";
import { listServices } from "@/modules/services/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { serviceLinks } from "@/features/clinic-manage/section-links";
import { Avatar, MgHeader, Pill, shell } from "@/features/clinic-manage/ui";

/**
 * Which doctor provides which service: one form per doctor, saved through updateDoctorAction. The doctor's other
 * fields go along hidden and unchanged, because the action takes the whole doctor.
 */
export default async function ServiceAssignmentPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, t, msgs, base }, tm, locale] = await Promise.all([pageContext(params), getTranslations("mg"), getLocale()]);
  if (!can(ctx, "services.manage") || !can(ctx, "doctors.manage")) return <NoPermission text={t("state.noPermission")} />;
  const f = ptFormat(locale, ctx.clinic.timezone);
  const [doctors, services] = await Promise.all([listDoctors(ctx), listServices(ctx)]);
  const active = services.filter((s) => s.isActive);
  const sorted = [...doctors].sort((a, b) => Number(b.isActive) - Number(a.isActive));
  return (
    <div className="@container text-ink" data-testid="mg-service-assignment">
      <MgHeader title={tm("sv.assignment.title")} lead={tm("sv.assignment.lead")} links={serviceLinks(base, tm, "assignment")} />
      {sorted.length === 0 ? <div className={cn(shell, "mt-6")}><Empty>{tm("team.doctors.empty")}</Empty></div> : (
        <ul className="mt-6 grid gap-4">
          {sorted.map((d) => {
            const own = d.serviceIds.filter((id) => active.some((s) => s.id === id)).length;
            return (
              <li key={d.id} className={shell}>
                <ActionForm action={updateDoctorAction.bind(null, slug, d.id)} messages={msgs} className="grid gap-4">
                  {(["displayName", "title", "specialty", "email", "photoUrl", "bio"] as const).map((k) => <input key={k} type="hidden" name={k} value={d[k] ?? ""} />)}
                  {/* Inactive services the doctor still has stay linked; they are not shown here. */}
                  {d.serviceIds.filter((id) => !active.some((s) => s.id === id)).map((id) => <input key={id} type="hidden" name="serviceIds[]" value={id} />)}
                  <div className="flex flex-wrap items-center gap-3">
                    <Avatar name={d.displayName} />
                    <span className="min-w-0 flex-1">
                      <bdi className="block truncate font-semibold">{d.title ? `${d.title} ${d.displayName}` : d.displayName}</bdi>
                      <span className="block text-sm text-muted">{tm("sv.assignment.count", { n: f.n(own), total: f.n(active.length) })}</span>
                    </span>
                    {!d.isActive && <Pill tone="muted">{tm("c.inactive")}</Pill>}
                  </div>
                  <fieldset>
                    <legend className="sr-only">{tm("team.f.services")}</legend>
                    <div className="flex flex-wrap gap-2">
                      {active.map((s) => (
                        <label key={s.id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-field px-4 has-checked:border-primary has-checked:bg-sky/60">
                          <input type="checkbox" name="serviceIds[]" value={s.id} defaultChecked={d.serviceIds.includes(s.id)} className="size-4 accent-[var(--primary)]" /><bdi>{s.name}</bdi>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <SubmitButton className={button("quiet", "justify-self-start rounded-full")}>{tm("c.save")}</SubmitButton>
                </ActionForm>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
