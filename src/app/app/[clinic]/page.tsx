import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader, STATUS_TONE } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { addDaysISO, formatInTimeZone, localDate, zonedToUtc } from "@/lib/time";
import { subdomainUrl } from "@/modules/domains/service";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "./_page";

export default async function OverviewPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<{ welcome?: string }> }) {
  const { ctx, t, base } = await pageContext(params);
  const sp = await searchParams;
  const tz = ctx.clinic.timezone;
  const today = localDate(new Date(), tz);
  const appts = can(ctx, "appointments.read")
    ? await listAppointments(ctx, { from: zonedToUtc(today, "00:00", tz), to: zonedToUtc(addDaysISO(today, 7), "00:00", tz) })
    : [];
  const upcoming = appts.filter((a) => a.status === "confirmed" || a.status === "pending");
  const todays = upcoming.filter((a) => localDate(a.startsAt, tz) === today);

  return (
    <>
      <PageHeader title={ctx.clinic.name} subtitle={<a className="btn-link" href={subdomainUrl(ctx.clinic.slug)} target="_blank" rel="noreferrer">{subdomainUrl(ctx.clinic.slug)}</a>} />
      {sp.welcome && <p className="alert-success mb-4">{t("onb.done")}</p>}
      {!ctx.clinic.onboardingCompletedAt && can(ctx, "settings.manage") && (
        <div className="mb-4 flex items-center justify-between rounded-lg bg-teal-50 p-4">
          <span>{t("onb.title")} — {t("onb.step", { n: Math.min(ctx.clinic.onboardingStep, 5) })}</span>
          <Link href={`${base}/onboarding`} className="btn-primary">{t("onb.resume")}</Link>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <Card title={t("appt.today")}><p className="text-3xl font-semibold" data-testid="today-count">{todays.length}</p></Card>
        <Card title={t("nav.appointments")}><p className="text-3xl font-semibold">{upcoming.length}</p><p className="text-sm text-slate-500">7d</p></Card>
        <Card title={t("nav.website")}><Link className="btn-link" href={`${base}/website`}>{t("web.editor")}</Link></Card>
      </div>
      {can(ctx, "appointments.read") && (
        <Card title={t("nav.appointments")} className="mt-4">
          {upcoming.length === 0 ? <EmptyState text={t("state.empty")} /> : (
            <table className="table">
              <tbody>
                {upcoming.slice(0, 15).map((a) => (
                  <tr key={a.id}>
                    <td>{formatInTimeZone(a.startsAt, tz, "EEE dd.MM HH:mm")}</td>
                    <td><Link className="btn-link" href={`${base}/appointments/${a.id}`}>{a.patientName}</Link></td>
                    <td>{a.serviceName}</td>
                    <td>{a.doctorName}</td>
                    <td><Badge tone={STATUS_TONE[a.status]}>{t(`status.${a.status}` as DictKey)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </>
  );
}
