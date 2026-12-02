import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { inScope, MAX_AHEAD, noticeBlock, noticeKinds, steps } from "../booking";
import { can, type Appointment, type Workspace } from "../contract";
import { ApptStatusBadge } from "../dashboard/appt-status";
import type { Membership } from "../store";
import { addDays, clock, dayFormat } from "../time";
import { DetailActions } from "./detail-actions";
import { NotifyForm } from "./notify-form";
import { StatusTrack } from "./status-track";
import { zoneOf } from "./list-page";
import { BASE } from "./query";

/** ترتيب اللوحات حين تصير عموداً واحداً: الحالة ثم الإجراءات ثم الباقي. */
const order: Record<string, number> = { status: 1, actions: 2, facts: 3, cancel: 4, notice: 5, payment: 6, log: 7 };

function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section aria-labelledby={id} style={{ order: order[id] }} className="min-w-0 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6"><h2 id={id} className="mb-4 text-lg font-semibold">{title}</h2>{children}</section>;
}

export function DetailPage({ workspace: w, member, appt: a, created }: { workspace: Workspace; member: Membership; appt: Appointment; created: boolean }) {
  const t = useTranslations("appt");
  const status = useTranslations("app.status");
  const source = useTranslations("app.source");
  const locale = useLocale();
  const f = dayFormat(locale);
  const join = useTranslations("app.alerts")("join");
  const name = (list: { id: string; name: string }[], id: string) => list.find((x) => x.id === id)?.name ?? "";
  const stamp = (s: string) => `${f.short(s)} ${s.slice(11)}`;
  const patient = w.patients[a.patientId];
  const service = w.services.find((s) => s.id === a.serviceId);
  const resource = w.resources.find((r) => r.kind === service?.resource && r.branchId === a.branchId);
  const history = w.log.map((e, i) => ({ ...e, i })).filter((e) => e.apptId === a.id).sort((x, y) => y.at.localeCompare(x.at) || y.i - x.i);
  const messages = w.messages.filter((m) => m.apptId === a.id).reverse();
  const money = a.payment && new Intl.NumberFormat(locale === "ar" ? "ar-u-nu-latn" : locale, { style: "currency", currency: a.payment.currency }).format(a.payment.amountCents / 100);
  const today = w.now.slice(0, 10);
  const list = steps(w, a, member);
  const changed = history.find((e) => e.kind === "status" || e.kind === "expired" || e.kind === "created");
  const body = (kind: "reminder" | "confirmation" | "changed" | "cancelled") => t(`msg.body.${kind}`, { clinic: `⁨${member.name}⁩`, day: f.long(a.day), time: clock(a.start) });
  const who = (x: string) => (x === "system" || x === "patient" ? t(`log.${x}`) : x);

  const facts: [string, ReactNode][] = [
    [t("detail.ref"), <bdi key="r" dir="ltr" className="tabular-nums">{a.ref}</bdi>],
    [t("detail.patient"), <bdi key="p">{patient?.name}</bdi>],
    ...(can.book(member.role) ? [[t("detail.phone"), <bdi key="ph" dir="ltr" className="block tabular-nums rtl:text-end">{patient?.phone}</bdi>] as [string, ReactNode]] : []),
    [t("detail.time"), <span key="t">{f.full(a.day)}<bdi dir="ltr" className="block tabular-nums rtl:text-end">{clock(a.start)} – {clock(a.start + a.duration)}</bdi></span>],
    [t("detail.zone"), <bdi key="z" dir="ltr" className="block rtl:text-end">{w.timeZone} ({zoneOf(w, a.day, a.start)})</bdi>],
    [t("detail.service"), t("form.duration", { name: service?.name ?? "", n: a.duration })],
    [t("detail.doctor"), name(w.doctors, a.doctorId)],
    [t("detail.branch"), name(w.branches, a.branchId)],
    ...(resource ? [[t("detail.resource"), resource.name] as [string, ReactNode]] : []),
    [t("detail.source"), source(a.source)],
    [t("detail.note"), a.note || t("detail.none")],
  ];
  const entry = (e: Workspace["log"][number]) =>
    e.kind === "status" ? t("log.status", { from: status(e.from as "pending"), to: status(e.to as "pending") })
    : e.kind === "moved" ? t("log.moved", { from: stamp(e.from!), to: stamp(e.to!) })
    : e.kind === "message" ? t("log.message", { kind: t(`msg.${e.to}` as "msg.reminder") })
    : t(`log.${e.kind}`);

  return (
    <div className="@container">
      <Breadcrumbs label={t("list")} parent={{ href: BASE, text: t("title") }} current={a.ref} />
      {created && <p role="status" className="mb-4 rounded-2xl bg-good px-5 py-3 text-good-ink">{t("detail.createdOk")}</p>}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-3xl font-semibold">{t("detail.title")} <bdi dir="ltr" className="whitespace-nowrap tabular-nums">{a.ref}</bdi></h1>
        <ApptStatusBadge value={a.status} large />
        <p className="mt-1 w-full text-muted">
          <bdi className="font-medium text-ink">{patient?.name}</bdi>{join}{f.long(a.day)}{join}<span className="tabular-nums">{clock(a.start)}</span>
          {a.holdUntil && <strong className="ms-3 font-medium text-ink">{t("holdUntil", { at: stamp(a.holdUntil) })}</strong>}
        </p>
      </header>
      <div className="mt-6 grid items-start gap-4 @min-[56rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="contents min-w-0 gap-4 @min-[56rem]:grid">
          <Panel id="status" title={t("state")}>
            <StatusTrack value={a.status} allowed={list.filter((s) => !s.block).map((s) => s.to)} />
            {changed && <p className="mt-3 text-sm text-muted">{t("detail.changed", { who: `⁨${who(changed.actor)}⁩`, at: stamp(changed.at) })}</p>}
          </Panel>
          <Panel id="facts" title={t("detail.facts")}>
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
            </dl>
          </Panel>
          <Panel id="log" title={t("detail.log")}>
            <ol className="grid">
              {history.map((e) => (
                <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
                  <span className="min-w-0"><span className="block font-medium">{entry(e)}</span>{e.note && <span className="block">{e.note}</span>}</span>
                  <span className="text-sm text-muted"><bdi>{who(e.actor)}</bdi>{join}<time dateTime={e.at} className="tabular-nums">{stamp(e.at)}</time></span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
        <div className="contents min-w-0 gap-4 @min-[56rem]:grid">
          <Panel id="actions" title={t("detail.actions")}>
            <DetailActions
              key={a.id}
              clinicId={w.clinicId} id={a.id} version={a.version} steps={list} hours={{ cancelled: w.policy.cancelHours, move: w.policy.moveHours }}
              serviceId={a.serviceId} doctorId={a.doctorId} day={a.day} today={today} max={addDays(today, MAX_AHEAD)}
              doctors={w.doctors.filter((d) => service?.doctorIds.includes(d.id) && inScope(member, { doctorId: d.id, branchId: d.branchId })).map(({ id, name: n }) => ({ id, name: n }))}
            />
          </Panel>
          <Panel id="notice" title={t("detail.notice")}>
            <p className="mb-3 text-sm text-muted">{t("detail.demo")}</p>
            <NotifyForm key={a.id} clinicId={w.clinicId} id={a.id} version={a.version} kinds={noticeKinds(a)} texts={{ reminder: body("reminder"), confirmation: body("confirmation") }} block={noticeBlock(w, a, member)} />
            <h3 className="mt-5 mb-2 font-medium">{t("detail.messages")}</h3>
            {messages.length === 0 ? <p className="text-muted">{t("detail.noMessages")}</p> : (
              <ol className="grid gap-2">
                {messages.map((m) => <li key={m.id} className="flex flex-wrap justify-between gap-x-4"><span>{t(`msg.${m.kind}`)}</span><time dateTime={m.at} className="text-sm text-muted tabular-nums">{stamp(m.at)}</time></li>)}
              </ol>
            )}
          </Panel>
          {a.cancel && <Panel id="cancel" title={t("detail.cancelTitle")}><p>{t(`act.reasons.${a.cancel.reason}`)}</p>{a.cancel.note && <p className="mt-1 text-muted">{a.cancel.note}</p>}</Panel>}
          <Panel id="payment" title={t("detail.payment")}>
            {a.payment ? (
              <>
                <p className="text-2xl font-semibold tabular-nums"><bdi>{money}</bdi></p>
                <p>{t(a.payment.status === "paid" ? "detail.paid" : "detail.refund")}</p>
              </>
            ) : <p className="text-muted">{t("detail.unpaid")}</p>}
          </Panel>
        </div>
      </div>
    </div>
  );
}
