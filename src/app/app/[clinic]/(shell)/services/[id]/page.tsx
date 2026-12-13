import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { toggleServiceAction, updateServiceAction } from "@/app/app/[clinic]/actions";
import { isRowId } from "@/app/app/[clinic]/appointment-input";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { listServices } from "@/modules/services/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { moneyFormat } from "@/features/clinic-manage/compute";
import { ServiceFields } from "@/features/clinic-manage/service-fields";
import { ActiveSwitch, Avatar, Figures, Panel, Pill, Saved } from "@/features/clinic-manage/ui";

/** One service: last-30-day figures and estimated revenue, its doctors, details and active switch (real backend). */
export default async function ServicePage({ params, searchParams }: { params: Promise<{ clinic: string; id: string }>; searchParams: Promise<{ created?: string }> }) {
  const p = await params;
  const [{ slug, ctx, t, msgs, base }, sp, tm, locale] = await Promise.all([pageContext(Promise.resolve(p)), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "services.manage")) return <NoPermission text={t("state.noPermission")} />;
  if (!isRowId(p.id)) notFound();
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const money = moneyFormat(locale, ctx.clinic.currency);
  const today = localDate(new Date(), tz);
  const readAppts = can(ctx, "appointments.read");
  const [services, doctors, appts] = await Promise.all([
    listServices(ctx), listDoctors(ctx),
    readAppts ? listAppointments(ctx, { from: zonedToUtc(addDaysISO(today, -30), "00:00", tz), to: zonedToUtc(addDaysISO(today, 1), "00:00", tz) }) : Promise.resolve([]),
  ]);
  const s = services.find((x) => x.id === p.id);
  if (!s) notFound();
  const mine = appts.filter((a) => a.serviceId === s.id);
  const done = mine.filter((a) => a.status === "completed").length;
  const providers = doctors.filter((d) => d.serviceIds.includes(s.id));

  return (
    <div className="@container text-ink" data-testid="mg-service">
      <Breadcrumbs label={tm("sv.title")} parent={{ href: `${base}/services`, text: tm("sv.title") }} current={s.name} />
      <Saved show={sp.created === "1"} text={tm("c.saved")} />
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-3xl font-semibold"><bdi>{s.name}</bdi></h1>
        <Pill tone={s.isPublic ? "info" : "muted"}>{s.isPublic ? tm("sv.public") : tm("sv.hidden")}</Pill>
        <p className="w-full text-muted tabular-nums">{tm("c.minutes", { n: f.n(s.durationMinutes) })}{s.bufferMinutes > 0 && ` · ${tm("sv.buffer", { n: f.n(s.bufferMinutes) })}`} · {s.priceCents != null ? money(s.priceCents) : tm("sv.noPrice")}</p>
      </header>

      <div className="mt-6 grid items-start gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-4">
          {readAppts && (
            <Figures onPage items={[
              { label: tm("sv.booked30"), value: f.n(mine.filter((a) => a.status !== "cancelled").length) },
              { label: tm("sv.done30"), value: f.n(done), tone: "text-good-ink" },
              { label: tm("sv.revenue30"), value: s.priceCents != null ? money(s.priceCents * done) : tm("sv.noPrice"), tone: "text-primary" },
              { label: tm("sv.col.doctors"), value: f.n(providers.filter((d) => d.isActive).length) },
            ]} />
          )}
          <Panel id="doctors" title={tm("sv.doctorsTitle")} aside={<Link href={`${base}/services/assignment`} className="text-sm text-primary underline-offset-4 hover:underline">{tm("sv.nav.assignment")}</Link>}>
            {providers.length === 0 ? <p className="rounded-2xl bg-warn px-4 py-3 text-warn-ink">{tm("sv.noDoctors")}</p> : (
              <ul className="grid gap-3 @min-[36rem]:grid-cols-2">
                {providers.map((d) => (
                  <li key={d.id} className="flex items-center gap-3">
                    <Avatar name={d.displayName} />
                    <span className="min-w-0">
                      {can(ctx, "doctors.manage") ? <Link href={`${base}/doctors/${d.id}`} className="block truncate font-medium text-primary underline-offset-4 hover:underline"><bdi>{d.title ? `${d.title} ${d.displayName}` : d.displayName}</bdi></Link> : <bdi className="block truncate font-medium">{d.displayName}</bdi>}
                      <span className="block truncate text-sm text-muted">{d.isActive ? d.specialty ?? tm("c.none") : tm("c.inactive")}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel id="details" title={tm("sv.details")}>
            <ActionForm action={updateServiceAction.bind(null, slug, s.id)} messages={msgs} className="@container grid gap-5">
              <ServiceFields t={tm} s={s} currency={ctx.clinic.currency} />
              <SubmitButton className={button("primary", "justify-self-start rounded-full")}>{tm("c.saveChanges")}</SubmitButton>
            </ActionForm>
          </Panel>
        </div>
        <Panel id="status" title={tm("c.status")}>
          <ActiveSwitch active={s.isActive} action={toggleServiceAction.bind(null, slug, s.id, !s.isActive)} msgs={msgs} texts={{
            active: tm("c.active"), inactive: tm("c.inactive"), activate: tm("c.activate"), deactivate: tm("c.deactivate"),
            activeHint: tm("sv.activeHint"), inactiveHint: tm("sv.inactiveHint"),
          }} />
        </Panel>
      </div>
    </div>
  );
}
