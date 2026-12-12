import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { isAppointmentId } from "@/app/app/[clinic]/appointment-input";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { pageContext } from "@/app/app/[clinic]/_page";
import { cancelAppointmentAction, rescheduleAppointmentAction, statusAction } from "@/app/app/[clinic]/actions";
import { can, isManager, scopedDoctorId } from "@/modules/rbac/policy";
import { getAppointmentDetail } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { shortName } from "@/modules/dashboard/service";
import { formatInTimeZone, localDate } from "@/lib/time";
import { formats } from "@/features/clinic-dashboard/format";
import { StatusBadge } from "@/features/clinic-dashboard/status";
import { allowedActions, type ApptStatus } from "@/features/clinic-appointments/query";
import { History, StatusTrack } from "@/features/clinic-appointments/status-track";
import { DetailActions } from "@/features/clinic-appointments/detail-actions";

/** Panel order when the layout becomes one column: status, actions, then the rest (as in workspace). */
const order: Record<string, number> = { status: 1, actions: 2, facts: 3, cancel: 4, notice: 5, payment: 6, log: 7 };
function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} style={{ order: order[id] }} className="min-w-0 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6">
      <h2 id={id} className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Appointment detail in the workspace look, on the real backend (spec 2026-12-12-clinic-appointments-design.md). */
export default async function AppointmentDetailPage({ params, searchParams }: { params: Promise<{ clinic: string; id: string }>; searchParams: Promise<{ created?: string }> }) {
  const p = await params;
  const [{ slug, ctx, t, i18n, msgs, base }, sp] = await Promise.all([pageContext(Promise.resolve(p)), searchParams]);
  if (!isAppointmentId(p.id)) notFound();
  // Same answer for "no such appointment" and "not yours": do not confirm that the id exists.
  const d = await getAppointmentDetail(ctx, p.id).catch((e: unknown) => {
    if (e instanceof AppError && (e.code === "NOT_FOUND" || e.code === "FORBIDDEN")) notFound();
    throw e;
  });
  const a = d.appt;
  const tz = ctx.clinic.timezone;
  const f = formats(i18n.intl, tz);
  const now = new Date();
  const day = localDate(a.startsAt, tz);
  const fullNames = can(ctx, "patients.read");
  const patient = fullNames ? d.patientName : shortName(d.patientName);
  const stamp = (x: Date) => `${f.short(localDate(x, tz))} ${f.time(x)}`;
  const allowed = allowedActions(a, { update: can(ctx, "appointments.update"), cancel: can(ctx, "appointments.cancel"), doctorOnly: scopedDoctorId(ctx) !== null, manager: isManager(ctx) }, now);
  const next: ApptStatus[] = [
    ...(allowed.confirm ? ["confirmed" as const] : []), ...(allowed.complete ? ["completed" as const] : []),
    ...(allowed.noShow ? ["no_show" as const] : []), ...(allowed.cancel ? ["cancelled" as const] : []),
  ];
  const doctors = allowed.reschedule ? (await listDoctors(ctx)).filter((x) => x.isActive && x.serviceIds.includes(a.serviceId)) : [];
  const minutes = Math.round((a.endsAt.getTime() - a.startsAt.getTime()) / 60000);
  const sourceKey = (["staff", "phone", "desk", "public"] as const).find((s) => s === a.source) ?? "staff";
  const soon = <span className="rounded-full bg-warn px-2 py-0.5 text-xs font-medium text-warn-ink">{t("ap.soon")}</span>;

  const facts: [string, ReactNode][] = [
    [t("ap.detail.patient"), <bdi key="p">{patient}</bdi>],
    ...(fullNames ? [
      [t("ap.detail.phone"), <bdi key="ph" dir="ltr" className="block tabular-nums rtl:text-end">{d.patientPhone ?? t("ap.detail.none")}</bdi>] as [string, ReactNode],
      [t("ap.detail.email"), <bdi key="em" dir="ltr" className="block rtl:text-end">{d.patientEmail ?? t("ap.detail.none")}</bdi>] as [string, ReactNode],
    ] : []),
    [t("ap.detail.time"), <span key="t">{f.long(day)}<bdi dir="ltr" className="block tabular-nums rtl:text-end">{f.time(a.startsAt)} – {f.time(a.endsAt)}</bdi></span>],
    [t("ap.detail.zone"), <bdi key="z" dir="ltr" className="block rtl:text-end">{tz} ({formatInTimeZone(a.startsAt, tz, "xxx")})</bdi>],
    [t("ap.detail.service"), <span key="s"><bdi>{d.serviceName}</bdi> · {t("ap.minutes", { n: minutes })}</span>],
    [t("ap.detail.doctor"), <bdi key="d">{d.doctorName}</bdi>],
    [t("ap.detail.branch"), <bdi key="b">{d.branchName}</bdi>],
    [t("ap.detail.source"), t(`ap.source.${sourceKey}`)],
    [t("ap.detail.note"), a.patientNote || t("ap.detail.none")],
  ];

  return (
    <div className="@container text-ink" data-testid="ap-detail">
      <Breadcrumbs label={t("ap.list")} parent={{ href: `${base}/appointments`, text: t("ap.title") }} current={patient} />
      {sp.created === "1" && <p role="status" className="mt-3 rounded-2xl bg-good px-5 py-3 text-good-ink">{t("ap.detail.created")}</p>}
      <header className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-3xl font-semibold">{t("ap.detail.title")} · <bdi>{patient}</bdi></h1>
        <StatusBadge value={a.status as ApptStatus} t={t} />
        <p className="mt-1 w-full text-muted">{f.long(day)} · <span className="tabular-nums">{f.time(a.startsAt)}</span> · <bdi>{d.doctorName}</bdi></p>
      </header>

      <div className="mt-6 grid items-start gap-4 @min-[56rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="contents min-w-0 gap-4 @min-[56rem]:grid">
          <Panel id="status" title={t("ap.detail.state")}><StatusTrack t={t} value={a.status as ApptStatus} next={next} /></Panel>
          <Panel id="facts" title={t("ap.detail.facts")}>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
            </dl>
          </Panel>
          <Panel id="log" title={t("ap.detail.log")}><History t={t} events={d.events} stamp={stamp} /></Panel>
        </div>
        <div className="contents min-w-0 gap-4 @min-[56rem]:grid">
          <Panel id="actions" title={t("ap.detail.actions")}>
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
                timezone: d.branchTz, intlLocale: i18n.intl, day: localDate(a.startsAt, d.branchTz), today: localDate(now, d.branchTz),
                doctors: doctors.map((x) => ({ id: x.id, name: x.displayName })),
              }}
              texts={{
                confirm: t("ap.act.confirm"), complete: t("ap.act.complete"), noShow: t("ap.act.noShow"), cancel: t("ap.act.cancel"),
                cancelConfirm: t("ap.act.cancelConfirm"), reason: t("ap.act.reason"), note: t("ap.act.note"),
                reasons: { patient: t("ap.act.reason.patient"), clinic: t("ap.act.reason.clinic"), doctor: t("ap.act.reason.doctor"), other: t("ap.act.reason.other") },
                move: t("ap.act.move"), moveDoctor: t("ap.act.moveDoctor"), moveSave: t("ap.act.moveSave"), back: t("ap.act.back"), none: t("ap.detail.noActions"),
                date: t("ap.form.date"), slots: t("ap.form.slots"), loading: t("ap.form.loading"), empty: t("ap.form.noSlots"), error: t("ap.form.slotError"),
              }}
            />
          </Panel>
          <Panel id="notice" title={t("ap.detail.notice")}>
            <p className="mb-3 flex items-center gap-2">{soon}</p>
            <button type="button" disabled className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-full border border-field px-5 text-muted opacity-60">{t("ap.detail.remind")}</button>
            <h3 className="mt-5 mb-2 font-medium">{t("ap.detail.messages")}</h3>
            <p className="text-muted">{t("ap.detail.none")}</p>
          </Panel>
          {a.status === "cancelled" && (
            <Panel id="cancel" title={t("ap.detail.cancelBox")}>
              {a.cancelReason && <p>{t(`ap.act.reason.${a.cancelReason}`)}</p>}
              {a.cancelNote && <p className="mt-1 text-muted">{a.cancelNote}</p>}
            </Panel>
          )}
          <Panel id="payment" title={t("ap.detail.payment")}><p className="flex items-center gap-2 text-muted">{soon}</p></Panel>
        </div>
      </div>
    </div>
  );
}
