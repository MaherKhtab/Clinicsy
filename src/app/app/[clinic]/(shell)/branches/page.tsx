import { MapPin, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listBranches, listWorkingHours } from "@/modules/branches/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { branchNow, doctorBranchIds, pickView } from "@/features/clinic-manage/compute";
import { branchLinks } from "@/features/clinic-manage/section-links";
import { MgHeader, Pill, Tabs } from "@/features/clinic-manage/ui";

type Search = Record<string, string | string[] | undefined>;
const VIEWS = ["active", "inactive", "all"] as const;

/** Branches in the workspace look: a card each with open-now, today's hours, doctors and the coming week (real backend). */
export default async function BranchesPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ ctx, t, base }, sp, tm, locale] = await Promise.all([pageContext(params), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "branches.manage")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const now = new Date();
  const today = localDate(now, tz);
  const view = pickView(sp, VIEWS, "active");
  const [branches, doctors, hours, appts] = await Promise.all([
    listBranches(ctx), listDoctors(ctx), listWorkingHours(ctx),
    can(ctx, "appointments.read") ? listAppointments(ctx, { from: now, to: zonedToUtc(addDaysISO(today, 8), "00:00", tz) }) : Promise.resolve(null),
  ]);
  const counts = { active: branches.filter((b) => b.isActive).length, inactive: branches.filter((b) => !b.isActive).length, all: branches.length };
  const shown = branches.filter((b) => view === "all" || b.isActive === (view === "active"));
  const activeDoctors = doctors.filter((d) => d.isActive);

  return (
    <div className="@container text-ink" data-testid="mg-branches">
      <MgHeader title={tm("br.title")} lead={tm("br.lead")} links={branchLinks(base, tm, "list")} action={{ href: `${base}/branches/new`, text: tm("br.add"), icon: Plus }} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Tabs label={tm("br.view.label")} items={VIEWS.map((v) => ({ href: v === "active" ? `${base}/branches` : `${base}/branches?view=${v}`, text: tm(`br.view.${v}`), n: f.n(counts[v]), on: view === v }))} />
        <p aria-live="polite" className="font-semibold">{tm("br.found", { n: f.n(shown.length) })}</p>
      </div>
      {shown.length === 0 ? <div className="mt-4 rounded-[20px] bg-paper p-6"><Empty>{tm("br.empty")}</Empty></div> : (
        <ul className="mt-4 grid gap-4 @min-[40rem]:grid-cols-2 @min-[70rem]:grid-cols-3">
          {shown.map((b) => {
            const state = branchNow(hours, b.id, now, b.timezone);
            const nDoctors = activeDoctors.filter((d) => doctorBranchIds(hours, d.id).ids.includes(b.id)).length;
            const week = appts?.filter((a) => a.branchId === b.id && (a.status === "pending" || a.status === "confirmed")).length;
            const where = [b.address, b.city].filter(Boolean).join(locale === "ar" ? "، " : ", ");
            return (
              <li key={b.id} className="relative flex flex-col rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-18px_rgb(14_28_47/.35)]">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`${base}/branches/${b.id}`} aria-label={tm("br.open", { name: b.name })} className="min-w-0 truncate text-lg font-semibold after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
                    <bdi>{b.name}</bdi>
                  </Link>
                  {!b.isActive ? <Pill tone="muted">{tm("c.inactive")}</Pill> : <Pill tone={state.open ? "good" : "muted"}>{state.open ? tm("c.openNow") : tm("c.closedNow")}</Pill>}
                </div>
                <p className="mt-2 flex items-start gap-2 text-sm"><MapPin aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} /><span className={cn(!where && "text-muted")}>{where || tm("br.contact.missing")}</span></p>
                <p className="mt-1 flex items-center gap-2 text-sm"><Phone aria-hidden className="size-4 shrink-0 text-muted" strokeWidth={1.75} />{b.phone ? <bdi dir="ltr">{b.phone}</bdi> : <span className="text-muted">{tm("br.contact.missing")}</span>}</p>
                <p className="mt-3 text-sm text-muted">{state.shift ? tm("c.hoursToday", { from: state.shift[0], to: state.shift[1] }) : tm("c.closedToday")}</p>
                <dl className={cn("mt-4 grid gap-2 rounded-2xl bg-ground/60 p-3 text-center", week === undefined ? "grid-cols-1" : "grid-cols-2")}>
                  <div className="min-w-0"><dt className="truncate text-xs text-muted">{tm("br.doctors")}</dt><dd className="font-semibold tabular-nums">{f.n(nDoctors)}</dd></div>
                  {week !== undefined && <div className="min-w-0"><dt className="truncate text-xs text-muted">{tm("br.week")}</dt><dd className="font-semibold tabular-nums">{f.n(week)}</dd></div>}
                </dl>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
