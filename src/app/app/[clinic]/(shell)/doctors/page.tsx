import { UserPlus } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listServices } from "@/modules/services/service";
import { listBranches, listWorkingHours } from "@/modules/branches/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { doctorBranchIds, doctorFigures, pickView } from "@/features/clinic-manage/compute";
import { teamLinks } from "@/features/clinic-manage/team-links";
import { Avatar, MgHeader, Pill, Tabs } from "@/features/clinic-manage/ui";

type Search = Record<string, string | string[] | undefined>;
const VIEWS = ["active", "inactive", "all"] as const;

/** Doctors in the workspace look: one card each with services, branches and appointment figures (real backend). */
export default async function DoctorsPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ ctx, t, base }, sp, tm, locale] = await Promise.all([pageContext(params), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "doctors.manage")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const now = new Date();
  const today = localDate(now, tz);
  const view = pickView(sp, VIEWS, "active");
  const [doctors, services, branches, hours, appts] = await Promise.all([
    listDoctors(ctx), listServices(ctx), listBranches(ctx), listWorkingHours(ctx),
    can(ctx, "appointments.read") ? listAppointments(ctx, { from: zonedToUtc(addDaysISO(today, -30), "00:00", tz), to: zonedToUtc(addDaysISO(today, 8), "00:00", tz) }) : Promise.resolve([]),
  ]);
  const counts = { active: doctors.filter((d) => d.isActive).length, inactive: doctors.filter((d) => !d.isActive).length, all: doctors.length };
  const shown = doctors.filter((d) => view === "all" || d.isActive === (view === "active"));
  const svcName = new Map(services.map((s) => [s.id, s.name]));
  const brName = new Map(branches.map((b) => [b.id, b.name]));
  const showFigures = can(ctx, "appointments.read");

  return (
    <div className="@container text-ink" data-testid="mg-doctors">
      <MgHeader title={tm("team.doctors.title")} lead={tm("team.doctors.lead")} links={teamLinks(ctx, base, tm, "doctors")} action={{ href: `${base}/doctors/new`, text: tm("team.doctors.add"), icon: UserPlus }} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs label={tm("team.doctors.view.label")} items={VIEWS.map((v) => ({ href: v === "active" ? `${base}/doctors` : `${base}/doctors?view=${v}`, text: tm(`team.doctors.view.${v}`), n: f.n(counts[v]), on: view === v }))} />
        <p aria-live="polite" className="font-semibold">{tm("team.doctors.found", { n: f.n(shown.length) })}</p>
      </div>
      {shown.length === 0 ? <div className="mt-4 rounded-[20px] bg-paper p-6"><Empty>{tm("team.doctors.empty")}</Empty></div> : (
        <ul className="mt-4 grid gap-4 @min-[40rem]:grid-cols-2 @min-[70rem]:grid-cols-3">
          {shown.map((d) => {
            const fig = doctorFigures(appts, d.id, now, tz);
            const where = doctorBranchIds(hours, d.id);
            const name = d.title ? `${d.title} ${d.displayName}` : d.displayName;
            const own = d.serviceIds.map((id) => svcName.get(id)).filter(Boolean) as string[];
            return (
              <li key={d.id} className="relative flex flex-col rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-18px_rgb(14_28_47/.35)]">
                <div className="flex items-start gap-3">
                  <Avatar name={d.displayName} />
                  <div className="min-w-0 flex-1">
                    <Link href={`${base}/doctors/${d.id}`} aria-label={tm("team.doctors.open", { name })} className="block truncate text-lg font-semibold after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
                      <bdi>{name}</bdi>
                    </Link>
                    <p className="truncate text-sm text-muted">{d.specialty ?? tm("c.none")}</p>
                  </div>
                  {!d.isActive && <Pill tone="muted">{tm("c.inactive")}</Pill>}
                </div>
                <p className="mt-3 text-sm"><span className="text-muted">{tm("team.doctors.services", { n: own.length })}: </span>{f.list(own.slice(0, 3))}{own.length > 3 && ` +${f.n(own.length - 3)}`}</p>
                <p className="mt-1 text-sm"><span className="text-muted">{tm("team.doctors.worksAt")}: </span>{f.list(where.ids.map((id) => brName.get(id)).filter((x): x is string => Boolean(x))) || tm("c.none")}{where.unset && <span className="text-muted"> · {tm("c.unset")}</span>}</p>
                {showFigures && (
                  <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-ground/60 p-3 text-center">
                    {([["today", fig.today], ["week", fig.week], ["done30", fig.done30]] as const).map(([k, v]) => (
                      <div key={k} className="min-w-0"><dt className="truncate text-xs text-muted">{tm(`team.doctors.${k}`)}</dt><dd className="font-semibold tabular-nums">{f.n(v)}</dd></div>
                    ))}
                  </dl>
                )}
                {showFigures && <p className="mt-3 text-sm text-muted">{fig.next ? <>{tm("team.doctors.next")}: <span className="text-ink">{localDate(fig.next, tz) === today ? tm("c.today") : f.day(fig.next, now)} <span className="tabular-nums">{f.time(fig.next)}</span></span></> : tm("team.doctors.noNext")}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
