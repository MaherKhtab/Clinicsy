import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button, field } from "@/components/ui/button";
import { localDate, localTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createExceptionAction, deleteExceptionAction, hoursAction, toggleBranchAction, updateBranchAction } from "@/app/app/[clinic]/actions";
import { isRowId } from "@/app/app/[clinic]/appointment-input";
import { can } from "@/modules/rbac/policy";
import { listDoctors } from "@/modules/doctors/service";
import { listStaff } from "@/modules/memberships/service";
import { listBranches, listExceptions, listWorkingHours } from "@/modules/branches/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { branchNow, doctorBranchIds } from "@/features/clinic-manage/compute";
import { BranchFields } from "@/features/clinic-manage/branch-fields";
import { ActiveSwitch, Avatar, Panel, Pill, Saved, hint, label } from "@/features/clinic-manage/ui";
import { WeekHours } from "@/features/clinic-manage/week-hours";

/** One branch: opening hours, holidays and closures, details, team and active switch (real backend). */
export default async function BranchPage({ params, searchParams }: { params: Promise<{ clinic: string; id: string }>; searchParams: Promise<{ created?: string }> }) {
  const p = await params;
  const [{ slug, ctx, t, msgs, base }, sp, tm, locale] = await Promise.all([pageContext(Promise.resolve(p)), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "branches.manage")) return <NoPermission text={t("state.noPermission")} />;
  if (!isRowId(p.id)) notFound();
  const showStaff = can(ctx, "staff.invite");
  const [branches, doctors, hours, exceptions, staff] = await Promise.all([
    listBranches(ctx), listDoctors(ctx), listWorkingHours(ctx), listExceptions(ctx), showStaff ? listStaff(ctx) : Promise.resolve(null),
  ]);
  const b = branches.find((x) => x.id === p.id);
  if (!b) notFound();
  const f = ptFormat(locale, b.timezone);
  const now = new Date();
  const state = branchNow(hours, b.id, now, b.timezone);
  const rows = hours.filter((h) => h.doctorId === null && h.branchId === b.id).map((h) => ({ weekday: h.weekday, startTime: h.start, endTime: h.end, kind: h.kind }));
  const closures = exceptions.filter((e) => e.branchId === b.id && e.endsAt.getTime() > now.getTime());
  const here = doctors.filter((d) => d.isActive && doctorBranchIds(hours, d.id).ids.includes(b.id));
  const members = staff?.members.filter((m) => m.status === "active" && (!m.branchIds?.length || m.branchIds.includes(b.id))) ?? [];
  const docName = new Map(doctors.map((d) => [d.id, d.displayName]));
  const hourTexts = { day: tm("hours.day"), from: tm("hours.from"), to: tm("hours.to"), break: tm("hours.break"), save: tm("hours.save"), hint: tm("hours.hint") };
  // A closure that ends at midnight covers whole days: show its last day, not the next one.
  const span = (start: Date, end: Date) => {
    const whole = localTime(start, b.timezone) === "00:00" && localTime(end, b.timezone) === "00:00";
    const last = whole ? new Date(end.getTime() - 60_000) : end;
    const a = whole ? f.day(start, now) : `${f.day(start, now)} ${f.time(start)}`;
    const z = whole ? f.day(last, now) : `${f.day(last, now)} ${f.time(last)}`;
    return localDate(start, b.timezone) === localDate(last, b.timezone) && whole ? a : `${a} – ${z}`;
  };

  return (
    <div className="@container text-ink" data-testid="mg-branch">
      <Breadcrumbs label={tm("br.title")} parent={{ href: `${base}/branches`, text: tm("br.title") }} current={b.name} />
      <Saved show={sp.created === "1"} text={tm("c.saved")} />
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold"><bdi>{b.name}</bdi></h1>
          <p className="mt-1 text-muted">{[b.city, tm("br.since", { date: f.date(b.createdAt) })].filter(Boolean).join(" · ")}</p>
        </div>
        {b.isActive && <Pill tone={state.open ? "good" : "warn"}>{state.open ? tm("c.openNow") : tm("c.closedNow")}{state.shift && ` · ${state.shift[0]}–${state.shift[1]}`}</Pill>}
      </header>

      <div className="mt-6 grid items-start gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-4">
          <Panel id="hours" title={tm("br.hours")}>
            <WeekHours idPrefix="bh" rows={rows} action={hoursAction.bind(null, slug, b.id, null)} msgs={msgs} locale={locale} texts={hourTexts} />
          </Panel>
          <Panel id="holidays" title={tm("br.holidays")}>
            {closures.length === 0 ? <p className="text-muted">{tm("br.noHolidays")}</p> : (
              <ul>
                {closures.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line/50 py-3 first:border-0 first:pt-0">
                    <span className="min-w-0">
                      <span className="block font-medium tabular-nums">{span(e.startsAt, e.endsAt)}</span>
                      <span className="block text-sm text-muted">{[e.reason, e.doctorId ? docName.get(e.doctorId) : null].filter(Boolean).join(" · ") || tm("c.none")}</span>
                    </span>
                    <ActionForm action={deleteExceptionAction.bind(null, slug, e.id)} messages={msgs} className="">
                      <SubmitButton className={button("quiet", "h-10 min-h-10 rounded-full px-4 text-sm")}>{tm("br.hDelete")}</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            )}
            <details className="mt-4 rounded-2xl bg-ground/50 open:bg-transparent">
              <summary className={cn(button("quiet", "w-full rounded-full"), "list-none [&::-webkit-details-marker]:hidden")}>{tm("br.addHoliday")}</summary>
              <ActionForm action={createExceptionAction.bind(null, slug)} messages={msgs} resetOnSuccess className="mt-4 grid gap-4 @min-[36rem]:grid-cols-2">
                <input type="hidden" name="branchId" value={b.id} />
                <div className={label}><label htmlFor="ex-from">{tm("br.hFrom")}</label><input id="ex-from" name="fromDate" type="date" lang="en-GB" required className={field} /></div>
                <div className={label}><label htmlFor="ex-to">{tm("br.hTo")}</label><input id="ex-to" name="toDate" type="date" lang="en-GB" required className={field} /></div>
                <div className={label}><label htmlFor="ex-from-t">{tm("br.hFromTime")} <span className="text-muted">({tm("c.optional")})</span></label><input id="ex-from-t" name="fromTime" type="time" lang="en-GB" className={field} /></div>
                <div className={label}><label htmlFor="ex-to-t">{tm("br.hToTime")} <span className="text-muted">({tm("c.optional")})</span></label><input id="ex-to-t" name="toTime" type="time" lang="en-GB" className={field} /></div>
                <p className={cn(hint, "@min-[36rem]:col-span-2")}>{tm("br.hTimeHint")}</p>
                <div className={cn(label, "@min-[36rem]:col-span-2")}><label htmlFor="ex-reason">{tm("br.hReason")}</label><input id="ex-reason" name="reason" maxLength={200} className={field} /></div>
                <SubmitButton className={button("primary", "justify-self-start rounded-full")}>{tm("br.hSave")}</SubmitButton>
              </ActionForm>
            </details>
          </Panel>
        </div>
        <div className="grid min-w-0 gap-4">
          <Panel id="status" title={tm("c.status")}>
            <ActiveSwitch active={b.isActive} action={toggleBranchAction.bind(null, slug, b.id, !b.isActive)} msgs={msgs} texts={{
              active: tm("c.active"), inactive: tm("c.inactive"), activate: tm("c.activate"), deactivate: tm("c.deactivate"),
              activeHint: tm("br.activeHint"), inactiveHint: tm("br.inactiveHint"),
            }} />
          </Panel>
          <Panel id="team" title={tm("br.team")}>
            <h3 className="text-sm text-muted">{tm("br.doctorsHere")}</h3>
            {here.length === 0 ? <p className="mt-1">{tm("br.noDoctors")}</p> : (
              <ul className="mt-2 grid gap-2">
                {here.map((d) => (
                  <li key={d.id} className="flex items-center gap-3">
                    <Avatar name={d.displayName} />
                    <span className="min-w-0">
                      {can(ctx, "doctors.manage") ? <Link href={`${base}/doctors/${d.id}`} className="block truncate font-medium text-primary underline-offset-4 hover:underline"><bdi>{d.title ? `${d.title} ${d.displayName}` : d.displayName}</bdi></Link> : <bdi className="block truncate font-medium">{d.displayName}</bdi>}
                      <span className="block truncate text-sm text-muted">{d.specialty ?? tm("c.none")}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {staff && (
              <>
                <h3 className="mt-5 text-sm text-muted">{tm("br.staffHere")}</h3>
                {members.length === 0 ? <p className="mt-1">{tm("br.noStaff")}</p> : (
                  <ul className="mt-2 grid gap-1">
                    {members.map((m) => <li key={m.id} className="flex justify-between gap-3"><bdi className="truncate">{m.fullName}</bdi>{!m.branchIds?.length && <span className="shrink-0 text-sm text-muted">{tm("br.teamPage.staffAll")}</span>}</li>)}
                  </ul>
                )}
              </>
            )}
          </Panel>
          <Panel id="details" title={tm("br.details")}>
            <ActionForm action={updateBranchAction.bind(null, slug, b.id)} messages={msgs} className="@container grid gap-5">
              <BranchFields t={tm} b={b} tz={ctx.clinic.timezone} />
              <SubmitButton className={button("primary", "justify-self-start rounded-full")}>{tm("c.saveChanges")}</SubmitButton>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
