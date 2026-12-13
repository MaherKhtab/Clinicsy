import { Plus } from "lucide-react";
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
import { listServices } from "@/modules/services/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { moneyFormat, pickView } from "@/features/clinic-manage/compute";
import { serviceLinks } from "@/features/clinic-manage/section-links";
import { MgHeader, Pill, Tabs, shell } from "@/features/clinic-manage/ui";

type Search = Record<string, string | string[] | undefined>;
const VIEWS = ["active", "inactive", "all"] as const;

/** Services in the workspace look: duration, price, website visibility, doctors and last-30-day bookings (real backend). */
export default async function ServicesPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<Search> }) {
  const [{ ctx, t, base }, sp, tm, locale] = await Promise.all([pageContext(params), searchParams, getTranslations("mg"), getLocale()]);
  if (!can(ctx, "services.manage")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const money = moneyFormat(locale, ctx.clinic.currency);
  const today = localDate(new Date(), tz);
  const view = pickView(sp, VIEWS, "active");
  const [services, doctors, appts] = await Promise.all([
    listServices(ctx), listDoctors(ctx),
    can(ctx, "appointments.read") ? listAppointments(ctx, { from: zonedToUtc(addDaysISO(today, -30), "00:00", tz), to: zonedToUtc(addDaysISO(today, 1), "00:00", tz) }) : Promise.resolve(null),
  ]);
  const counts = { active: services.filter((s) => s.isActive).length, inactive: services.filter((s) => !s.isActive).length, all: services.length };
  const shown = services.filter((s) => view === "all" || s.isActive === (view === "active"));
  const cols = (["service", "duration", "price", "doctors", ...(appts ? ["booked"] : [])] as const);
  const cell = "min-w-0 @min-[52rem]:table-cell @min-[52rem]:border-t @min-[52rem]:border-line/50 @min-[52rem]:py-3 @min-[52rem]:pe-4 @min-[52rem]:align-middle";
  const tag = "text-sm text-muted @min-[52rem]:hidden";

  return (
    <div className="@container text-ink" data-testid="mg-services">
      <MgHeader title={tm("sv.title")} lead={tm("sv.lead")} links={serviceLinks(base, tm, "list")} action={{ href: `${base}/services/new`, text: tm("sv.add"), icon: Plus }} />
      <section aria-labelledby="found" className={cn(shell, "mt-6")}>
        <Tabs label={tm("sv.view.label")} items={VIEWS.map((v) => ({ href: v === "active" ? `${base}/services` : `${base}/services?view=${v}`, text: tm(`sv.view.${v}`), n: f.n(counts[v]), on: view === v }))} />
        <h2 id="found" aria-live="polite" className="mt-5 mb-3 text-lg font-semibold">{tm("sv.found", { n: f.n(shown.length) })}</h2>
        {shown.length === 0 ? <Empty>{tm("sv.empty")}</Empty> : (
          <table className="block w-full @min-[52rem]:table">
            <thead className="sr-only @min-[52rem]:not-sr-only @min-[52rem]:table-header-group">
              <tr>{cols.map((c) => <th key={c} scope="col" className="pe-4 pb-2 text-start text-sm font-normal text-muted">{tm(`sv.col.${c}`)}</th>)}</tr>
            </thead>
            <tbody className="block @min-[52rem]:table-row-group">
              {shown.map((s) => {
                const nDoctors = doctors.filter((d) => d.isActive && d.serviceIds.includes(s.id)).length;
                const booked = appts?.filter((a) => a.serviceId === s.id && a.status !== "cancelled").length;
                return (
                  <tr key={s.id} className="relative grid gap-1 border-t border-line/50 py-4 hover:bg-sky/25 @min-[52rem]:table-row @min-[52rem]:border-0">
                    <th scope="row" className={cn(cell, "text-start font-normal @min-[52rem]:w-[40%]")}>
                      <span className="flex flex-wrap items-center gap-2">
                        <Link href={`${base}/services/${s.id}`} aria-label={tm("sv.open", { name: s.name })} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"><bdi>{s.name}</bdi></Link>
                        <Pill tone={s.isPublic ? "info" : "muted"}>{s.isPublic ? tm("sv.public") : tm("sv.hidden")}</Pill>
                        {!s.isActive && <Pill tone="muted">{tm("c.inactive")}</Pill>}
                      </span>
                      {s.description && <span className="mt-0.5 line-clamp-1 block text-sm text-muted">{s.description}</span>}
                    </th>
                    <td className={cn(cell, "tabular-nums")}><span className={tag}>{tm("sv.col.duration")}: </span>{tm("c.minutes", { n: f.n(s.durationMinutes) })}{s.bufferMinutes > 0 && <span className="block text-sm text-muted">{tm("sv.buffer", { n: f.n(s.bufferMinutes) })}</span>}</td>
                    <td className={cn(cell, "tabular-nums")}><span className={tag}>{tm("sv.col.price")}: </span>{s.priceCents != null ? money(s.priceCents) : <span className="text-muted">{tm("sv.noPrice")}</span>}</td>
                    <td className={cn(cell, "tabular-nums")}><span className={tag}>{tm("sv.col.doctors")}: </span>{nDoctors ? f.n(nDoctors) : <span className="text-warn-ink">{f.n(0)}</span>}</td>
                    {booked !== undefined && <td className={cn(cell, "tabular-nums")}><span className={tag}>{tm("sv.col.booked")}: </span>{f.n(booked)}</td>}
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
