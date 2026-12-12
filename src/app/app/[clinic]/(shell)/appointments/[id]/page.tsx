import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AppError } from "@/lib/errors";
import { isAppointmentId } from "@/app/app/[clinic]/appointment-input";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { pageContext } from "@/app/app/[clinic]/_page";
import { cancelAppointmentAction, rescheduleAppointmentAction, statusAction } from "@/app/app/[clinic]/actions";
import { can, isManager, scopedDoctorId } from "@/modules/rbac/policy";
import { getAppointmentDetail, listAppointmentMessages } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { shortName } from "@/modules/dashboard/service";
import { localDate, localTime } from "@/lib/time";
import { ApptStatusBadge } from "@/features/clinic-app/dashboard/appt-status";
import { StatusTrack } from "@/features/clinic-app/appointments/status-track";
import { dayFormat } from "@/features/clinic-app/time";
import { offsetLabel } from "@/features/clinic-app/zone";
import { allowedActions, offsetMinutes, STATUSES, type ApptStatus } from "@/features/clinic-appointments/query";
import { DetailActions } from "@/features/clinic-appointments/detail-actions";
import { NotifyPreview } from "@/features/clinic-appointments/notify-preview";

/** Panel order when the layout becomes one column: status, actions, then the rest (as in the workspace). */
const order: Record<string, number> = { status: 1, actions: 2, facts: 3, cancel: 4, notice: 5, payment: 6, log: 7 };
function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} style={{ order: order[id] }} className="min-w-0 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6">
      <h2 id={id} className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const MSG_KIND: Record<string, "confirmation" | "reminder" | "changed" | "cancelled" | undefined> = {
  appointment_confirmation: "confirmation", appointment_reminder: "reminder", appointment_rescheduled: "changed", appointment_cancelled: "cancelled",
};
const SOURCE: Record<string, "website" | "phone" | "desk" | undefined> = { public: "website", phone: "phone", desk: "desk" };

/**
 * Appointment detail in the workspace layout, on the real backend (spec 2026-12-12-clinic-appointments-design.md).
 * No backend yet: appointment numbers (the title names the patient instead) and sending a new notice.
 */
export default async function AppointmentDetailPage({ params, searchParams }: { params: Promise<{ clinic: string; id: string }>; searchParams: Promise<{ created?: string }> }) {
  const p = await params;
  const [{ slug, ctx, t, msgs, base }, sp, ta, ts, tsrc, join, locale] = await Promise.all([
    pageContext(Promise.resolve(p)), searchParams, getTranslations("appt"), getTranslations("app.status"), getTranslations("app.source"),
    getTranslations("app.alerts").then((x) => x("join")), getLocale(),
  ]);
  if (!isAppointmentId(p.id)) notFound();
  // Same answer for "no such appointment" and "not yours": do not confirm that the id exists.
  const d = await getAppointmentDetail(ctx, p.id).catch((e: unknown) => {
    if (e instanceof AppError && (e.code === "NOT_FOUND" || e.code === "FORBIDDEN")) notFound();
    throw e;
  });
  const a = d.appt;
  const tz = ctx.clinic.timezone;
  const f = dayFormat(locale);
  const now = new Date();
  const day = localDate(a.startsAt, tz);
  const time = (x: Date) => localTime(x, tz);
  const stamp = (x: Date) => `${f.short(localDate(x, tz))} ${time(x)}`;
  const desk = can(ctx, "patients.read");
  const patient = desk ? d.patientName : shortName(d.patientName);
  const allowed = allowedActions(a, { update: can(ctx, "appointments.update"), cancel: can(ctx, "appointments.cancel"), doctorOnly: scopedDoctorId(ctx) !== null, manager: isManager(ctx) }, now);
  const next: ApptStatus[] = [
    ...(allowed.confirm ? ["confirmed" as const] : []), ...(allowed.complete ? ["completed" as const] : []),
    ...(allowed.noShow ? ["no_show" as const] : []), ...(allowed.cancel ? ["cancelled" as const] : []),
  ];
  const [doctors, messages] = await Promise.all([
    allowed.reschedule ? listDoctors(ctx).then((l) => l.filter((x) => x.isActive && x.serviceIds.includes(a.serviceId))) : [],
    listAppointmentMessages(ctx, a.id).catch(() => []),
  ]);
  const minutes = Math.round((a.endsAt.getTime() - a.startsAt.getTime()) / 60000);
  const source = SOURCE[a.source];
  const who = (e: { actorKind: string; actorName: string | null }) => e.actorName ?? (e.actorKind === "patient" ? ta("log.patient") : ta("log.system"));
  const statusOf = (v: unknown) => ((STATUSES as readonly string[]).includes(String(v)) ? ts(String(v) as ApptStatus) : String(v ?? ""));
  const entry = (e: (typeof d.events)[number]) =>
    e.type.startsWith("status.") ? ta("log.status", { from: statusOf(e.data.from ?? "confirmed"), to: statusOf(e.type.slice(7)) })
    : e.type === "cancelled" ? ta("log.status", { from: statusOf(e.data.from ?? "confirmed"), to: ts("cancelled") })
    : e.type === "rescheduled" && typeof e.data.from === "string" && typeof e.data.to === "string" ? ta("log.moved", { from: stamp(new Date(e.data.from)), to: stamp(new Date(e.data.to)) })
    : ta("log.created");
  const changed = d.events.find((e) => e.type.startsWith("status.") || e.type === "cancelled" || e.type === "created");
  const live = (a.status === "pending" || a.status === "confirmed") && a.startsAt.getTime() > now.getTime();
  const body = (kind: "reminder" | "confirmation") => ta(`msg.body.${kind}`, { clinic: `⁨${ctx.clinic.name}⁩`, day: f.long(day), time: time(a.startsAt) });

  const facts: [string, ReactNode][] = [
    [ta("detail.patient"), <bdi key="p">{patient}</bdi>],
    ...(desk ? [[ta("detail.phone"), <bdi key="ph" dir="ltr" className="block tabular-nums rtl:text-end">{d.patientPhone ?? ta("detail.none")}</bdi>] as [string, ReactNode]] : []),
    [ta("detail.time"), <span key="t">{f.full(day)}<bdi dir="ltr" className="block tabular-nums rtl:text-end">{time(a.startsAt)} – {time(a.endsAt)}</bdi></span>],
    [ta("detail.zone"), <bdi key="z" dir="ltr" className="block rtl:text-end">{tz} ({offsetLabel(offsetMinutes(a.startsAt, tz))})</bdi>],
    [ta("detail.service"), ta("form.duration", { name: d.serviceName, n: minutes })],
    [ta("detail.doctor"), d.doctorName],
    [ta("detail.branch"), d.branchName],
    [ta("detail.source"), source ? tsrc(source) : t("ap.source.staff")],
    [ta("detail.note"), a.patientNote || ta("detail.none")],
  ];

  return (
    <div className="@container text-ink" data-testid="ap-detail">
      <Breadcrumbs label={ta("list")} parent={{ href: `${base}/appointments`, text: ta("title") }} current={patient} />
      {sp.created === "1" && <p role="status" className="mb-4 rounded-2xl bg-good px-5 py-3 text-good-ink">{ta("detail.createdOk")}</p>}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-3xl font-semibold">{ta("detail.title")} · <bdi>{patient}</bdi></h1>
        <ApptStatusBadge value={a.status as ApptStatus} large />
        <p className="mt-1 w-full text-muted">
          <bdi className="font-medium text-ink">{patient}</bdi>{join}{f.long(day)}{join}<span className="tabular-nums">{time(a.startsAt)}</span>
        </p>
      </header>

      <div className="mt-6 grid items-start gap-4 @min-[56rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="contents min-w-0 gap-4 @min-[56rem]:grid">
          <Panel id="status" title={ta("state")}>
            <StatusTrack value={a.status as ApptStatus} allowed={next} />
            {changed && <p className="mt-3 text-sm text-muted">{ta("detail.changed", { who: `⁨${who(changed)}⁩`, at: stamp(changed.createdAt) })}</p>}
          </Panel>
          <Panel id="facts" title={ta("detail.facts")}>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
            </dl>
          </Panel>
          <Panel id="log" title={ta("detail.log")}>
            <ol className="grid">
              {d.events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
                  <span className="min-w-0"><span className="block font-medium">{entry(e)}</span>{typeof e.data.note === "string" && e.data.note && <span className="block">{e.data.note}</span>}</span>
                  <span className="text-sm text-muted"><bdi>{who(e)}</bdi>{join}<time dateTime={e.createdAt.toISOString()} className="tabular-nums">{stamp(e.createdAt)}</time></span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="contents min-w-0 gap-4 @min-[56rem]:grid">
          <Panel id="actions" title={ta("detail.actions")}>
            <DetailActions
              key={`${a.id}-${a.version}`}
              msgs={msgs}
              actions={{
                confirm: allowed.confirm ? statusAction.bind(null, slug, a.id, "confirmed") : undefined,
                complete: allowed.complete ? statusAction.bind(null, slug, a.id, "completed") : undefined,
                noShow: allowed.noShow ? statusAction.bind(null, slug, a.id, "no_show") : undefined,
                cancel: allowed.cancel ? cancelAppointmentAction.bind(null, slug, a.id) : undefined,
                move: allowed.reschedule ? rescheduleAppointmentAction.bind(null, slug, a.id) : undefined,
              }}
              slots={{
                endpoint: `/api/app/${slug}/slots`, branchId: a.branchId, serviceId: a.serviceId, doctorId: a.doctorId, exclude: a.id,
                timezone: d.branchTz, day: localDate(a.startsAt, d.branchTz), today: localDate(now, d.branchTz),
                doctors: doctors.map((x) => ({ id: x.id, name: x.displayName })),
              }}
            />
          </Panel>
          <Panel id="notice" title={ta("detail.notice")}>
            <NotifyPreview kinds={a.status === "confirmed" ? ["reminder", "confirmation"] : ["reminder"]} texts={{ reminder: body("reminder"), confirmation: body("confirmation") }}
              block={!can(ctx, "appointments.update") ? "permission" : !live ? "transition" : null} soon={t("ap.soon")} />
            <h3 className="mt-5 mb-2 font-medium">{ta("detail.messages")}</h3>
            {messages.length === 0 ? <p className="text-muted">{ta("detail.noMessages")}</p> : (
              <ol className="grid gap-2">
                {messages.map((m) => {
                  const k = MSG_KIND[m.kind];
                  return k && <li key={m.id} className="flex flex-wrap justify-between gap-x-4"><span>{ta(`msg.${k}`)}</span><time dateTime={m.at.toISOString()} className="text-sm text-muted tabular-nums">{stamp(m.at)}</time></li>;
                })}
              </ol>
            )}
          </Panel>
          {a.status === "cancelled" && a.cancelReason && (
            <Panel id="cancel" title={ta("detail.cancelTitle")}>
              <p>{ta(`act.reasons.${a.cancelReason}`)}</p>
              {a.cancelNote && <p className="mt-1 text-muted">{a.cancelNote}</p>}
            </Panel>
          )}
          <Panel id="payment" title={ta("detail.payment")}><p className="text-muted">{ta("detail.unpaid")}</p></Panel>
        </div>
      </div>
    </div>
  );
}
