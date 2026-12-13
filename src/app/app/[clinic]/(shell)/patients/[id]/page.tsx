import { CalendarPlus, ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { AppError } from "@/lib/errors";
import { localDate } from "@/lib/time";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { erasePatientAction, updatePatientAction } from "@/app/app/[clinic]/actions";
import { isRowId } from "@/app/app/[clinic]/appointment-input";
import { can } from "@/modules/rbac/policy";
import { getPatient } from "@/modules/patients/service";
import { ApptStatusBadge } from "@/features/clinic-app/dashboard/appt-status";
import type { ApptStatus } from "@/features/clinic-appointments/query";
import { ptFormat } from "@/features/clinic-patients/format";
import { EraseButton, FactsEditor } from "@/features/clinic-patients/profile-parts";
import { FIELD, ageOn, initials, missingOf } from "@/features/clinic-patients/query";

const shell = "min-w-0 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6";
function Panel({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn(shell, className)}>
      <h2 id={id} className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** One patient's administrative file in the workspace look: details, consents, appointment figures and history, GDPR rights. */
export default async function PatientFilePage({ params, searchParams }: { params: Promise<{ clinic: string; id: string }>; searchParams: Promise<{ created?: string }> }) {
  const p = await params;
  const [{ slug, ctx, t, msgs, base }, sp, tp, locale] = await Promise.all([pageContext(Promise.resolve(p)), searchParams, getTranslations("pt"), getLocale()]);
  if (!can(ctx, "patients.read")) return <NoPermission text={t("state.noPermission")} />;
  if (!isRowId(p.id)) notFound();
  const { patient, history } = await getPatient(ctx, p.id).catch((e: unknown) => {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  });
  const tz = ctx.clinic.timezone;
  const f = ptFormat(locale, tz);
  const now = new Date();
  const today = localDate(now, tz);
  const manage = can(ctx, "patients.manage");
  const age = ageOn(patient.dateOfBirth, today);
  const gaps = missingOf(patient);
  const live = (s: string) => s === "pending" || s === "confirmed";
  const upcoming = history.filter((h) => live(h.status) && h.startsAt.getTime() > now.getTime()).reverse();
  const past = history.filter((h) => !upcoming.includes(h));
  const count = (s: string) => history.filter((h) => h.status === s).length;
  const visits = count("completed");
  const noShows = count("no_show");
  const attendance = visits + noShows > 0 ? visits / (visits + noShows) : null;
  const lang = (["ar", "de", "en"] as const).find((l) => l === patient.preferredLocale) ?? "de";

  const facts: [string, ReactNode][] = [
    [tp("f.phone"), patient.phone ? <bdi dir="ltr" className="block tabular-nums rtl:text-end">{patient.phone}</bdi> : <span className="text-muted">{tp("missing.phone")}</span>],
    [tp("f.email"), patient.email ? <bdi dir="ltr" className="block break-all rtl:text-end">{patient.email}</bdi> : <span className="text-muted">{tp("missing.email")}</span>],
    [tp("f.dob"), patient.dateOfBirth ? <span>{f.birth(patient.dateOfBirth)}{age !== null && <span className="text-muted"> · {tp("age", { n: f.n(age) })}</span>}</span> : <span className="text-muted">{tp("missing.dateOfBirth")}</span>],
    [tp("f.lang"), <span key="l" lang={lang}>{tp(`f.langs.${lang}`)}</span>],
    [tp("p.note"), patient.adminNote ? <span className="whitespace-pre-line">{patient.adminNote}</span> : <span className="text-muted">{tp("p.none")}</span>],
  ];
  const figures: [string, number, string][] = [
    [tp("p.upcoming"), upcoming.length, "text-primary"], [tp("p.visits"), visits, "text-good-ink"],
    [tp("p.noShows"), noShows, "text-warn-ink"], [tp("p.cancelled"), count("cancelled"), "text-muted"],
  ];
  const row = (h: (typeof history)[number]) => (
    <li key={h.id} className="relative flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/50 py-3 transition-colors first:border-0 hover:bg-sky/25">
      <span className="w-28 shrink-0">
        <span className="block font-medium">{localDate(h.startsAt, tz) === today ? tp("today") : f.day(h.startsAt, now)}</span>
        <span className="block text-sm text-muted tabular-nums">{f.time(h.startsAt)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <Link href={`${base}/appointments/${h.id}`} className="font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary">
          <bdi>{h.serviceName}</bdi>
        </Link>
        <span className="block text-sm text-muted"><bdi>{h.doctorName}</bdi> · <bdi>{h.branchName}</bdi> · {tp("p.minutes", { n: f.n(Math.round((h.endsAt.getTime() - h.startsAt.getTime()) / 60000)) })}</span>
      </span>
      <ApptStatusBadge value={h.status as ApptStatus} />
      <ChevronRight aria-hidden className="size-4 text-muted rtl:-scale-x-100" />
    </li>
  );

  return (
    <div className="@container text-ink" data-testid="pt-file">
      <Breadcrumbs label={tp("list")} parent={{ href: `${base}/patients/files`, text: tp("files") }} current={patient.fullName} />
      {sp.created === "1" && <p role="status" className="mb-4 rounded-2xl bg-good px-5 py-3 text-good-ink">{t("common.saved")}</p>}
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-sky text-2xl font-semibold text-primary">{initials(patient.fullName)}</span>
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold"><span className="sr-only">{tp("p.title")}: </span><bdi>{patient.fullName}</bdi></h1>
            <p className="mt-1 text-muted">{tp("p.since", { date: f.date(patient.createdAt) })}{attendance !== null && <> · {tp("p.attendance", { p: f.pct(attendance) })}</>}</p>
          </div>
        </div>
        {can(ctx, "appointments.create") && (
          <Link href={`${base}/appointments/new?patient=${patient.id}`} className={button("primary", "w-full rounded-full sm:w-auto")}><CalendarPlus aria-hidden className="size-5" strokeWidth={1.75} />{tp("p.book")}</Link>
        )}
      </header>
      {gaps.length > 0 && <p className="mt-4 rounded-2xl bg-warn px-5 py-3 text-warn-ink">{tp("p.gaps", { list: f.list(gaps.map((g) => tp(FIELD[g]))) })}</p>}

      <div className="mt-6 grid items-start gap-4 @min-[56rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-4">
          <Panel id="stats" title={tp("p.stats")}>
            <dl className="grid grid-cols-2 gap-3 @min-[36rem]:grid-cols-4">
              {figures.map(([label, n, tone]) => (
                <div key={label} className="rounded-2xl bg-ground/60 p-4">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className={cn("mt-1 text-3xl font-semibold tabular-nums", n > 0 ? tone : "text-muted")}>{f.n(n)}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel id="history" title={tp("p.history")}>
            {history.length === 0 ? <p className="text-muted">{tp("p.noHistory")}</p> : (
              <div className="grid gap-5">
                {upcoming.length > 0 && <div><h3 className="mb-1 text-sm font-medium text-muted">{tp("p.upcomingList")}</h3><ol>{upcoming.map(row)}</ol></div>}
                {past.length > 0 && <div><h3 className="mb-1 text-sm font-medium text-muted">{tp("p.past")}</h3><ol>{past.map(row)}</ol></div>}
              </div>
            )}
          </Panel>
        </div>

        <div className="grid min-w-0 gap-4">
          <Panel id="facts" title={tp("p.facts")}>
            <FactsEditor
              key={patient.updatedAt.toISOString()} msgs={msgs} today={today}
              action={manage ? updatePatientAction.bind(null, slug, patient.id) : undefined}
              initial={{ fullName: patient.fullName, phone: patient.phone ?? "", email: patient.email ?? "", dateOfBirth: patient.dateOfBirth ?? "", preferredLocale: lang, consentMarketing: patient.consentMarketing, adminNote: patient.adminNote ?? "" }}
            >
              <dl className="grid gap-4">
                {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
              </dl>
            </FactsEditor>
          </Panel>
          <Panel id="consents" title={tp("p.consents")}>
            <dl className="grid gap-3">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted">{tp("p.privacy")}</dt>
                <dd className="text-end">{patient.consentPrivacyAt ? tp("p.privacyAt", { date: f.date(patient.consentPrivacyAt) }) : <span className="text-muted">{tp("p.privacyNone")}</span>}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted">{tp("p.marketing")}</dt>
                <dd className={cn("rounded-full px-2.5 py-0.5 text-sm font-medium", patient.consentMarketing ? "bg-good text-good-ink" : "bg-ground text-muted")}>{patient.consentMarketing ? tp("p.yes") : tp("p.no")}</dd>
              </div>
            </dl>
          </Panel>
          {manage && (
            <Panel id="data" title={tp("p.data")}>
              <p className="text-sm text-muted">{tp("p.exportHint")}</p>
              <a href={`/api/app/${slug}/patients/${patient.id}/export`} className={button("quiet", "mt-3 w-full rounded-full")}><Download aria-hidden className="size-5" strokeWidth={1.75} />{tp("p.export")}</a>
              <p className="mt-5 text-sm text-muted">{tp("p.eraseHint")}</p>
              <EraseButton action={erasePatientAction.bind(null, slug, patient.id)} msgs={msgs} label={tp("p.erase")} confirm={tp("p.eraseConfirm")} />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
