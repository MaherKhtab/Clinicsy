import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, CalendarCheck2, CalendarRange, CheckCircle2, Globe } from "lucide-react";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { addDaysISO, formatInTimeZone, localDate, zonedToUtc } from "@/lib/time";
import { subdomainUrl } from "@/modules/domains/service";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { cta } from "@/features/marketing/home/ui";
import { pageContext } from "@/app/app/[clinic]/_page";

/** Same tones as before (STATUS_TONE), in the colours of the sign-in pages. */
const STATUS_STYLE = {
  pending: "bg-warn text-warn-ink",
  confirmed: "bg-sky text-ink",
  cancelled: "bg-bad text-bad-ink",
  completed: "bg-good text-good-ink",
  no_show: "bg-ground text-muted border border-line",
} as const;

const enter = (i: number) => ({ "--i": i }) as CSSProperties;

function Tile({ title, icon, i, children }: { title: string; icon: ReactNode; i: number; children: ReactNode }) {
  return (
    <section className="motion-safe:fy-enter rounded-2xl border border-line bg-paper p-5" style={enter(i)}>
      <h2 className="flex items-center gap-2.5 font-medium text-muted">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky text-primary">{icon}</span>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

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
  const site = subdomainUrl(ctx.clinic.slug);
  const step = Math.min(ctx.clinic.onboardingStep, 5);

  return (
    <div className="text-ink">
      <header className="motion-safe:fy-enter mb-8">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance">{ctx.clinic.name}</h1>
        <a href={site} target="_blank" rel="noreferrer" dir="ltr"
          className="mt-2 inline-flex items-center gap-1 rounded-md text-primary underline-offset-4 hover:underline">
          {site.replace(/^https?:\/\//, "")}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </header>

      {sp.welcome && (
        <p role="status" className="motion-safe:fy-enter mb-5 flex items-center gap-3 rounded-2xl bg-good px-5 py-4 font-medium text-good-ink">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
          {t("onb.done")}
        </p>
      )}

      {!ctx.clinic.onboardingCompletedAt && can(ctx, "settings.manage") && (
        <div className="motion-safe:fy-enter mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-paper p-5" style={enter(1)}>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{t("onb.title")} — {t("onb.step", { n: step })}</p>
            <div className="mt-3 flex max-w-xs gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-primary" : "bg-sky"}`} />
              ))}
            </div>
          </div>
          <Link href={`${base}/onboarding`} className={cta("primary")}>{t("onb.resume")}</Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Tile title={t("appt.today")} icon={<CalendarCheck2 className="size-4" aria-hidden="true" />} i={2}>
          <p className="text-4xl font-semibold tabular-nums" data-testid="today-count">{todays.length}</p>
        </Tile>
        <Tile title={t("nav.appointments")} icon={<CalendarRange className="size-4" aria-hidden="true" />} i={3}>
          <p className="text-4xl font-semibold tabular-nums">{upcoming.length}</p>
          <p className="mt-1 text-sm text-muted">7d</p>
        </Tile>
        <Tile title={t("nav.website")} icon={<Globe className="size-4" aria-hidden="true" />} i={4}>
          <Link href={`${base}/website`} className={cta("quiet", "min-h-10 px-4")}>{t("web.editor")}</Link>
        </Tile>
      </div>

      {can(ctx, "appointments.read") && (
        <section className="motion-safe:fy-enter mt-4 rounded-2xl border border-line bg-paper p-5 shadow-[0_30px_60px_-40px_color-mix(in_oklab,var(--ink)_60%,transparent)]" style={enter(5)}>
          <h2 className="text-lg font-semibold">{t("nav.appointments")}</h2>
          {upcoming.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-line bg-ground p-8 text-center text-muted" data-state="empty">
              <p>{t("state.empty")}</p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-separate border-spacing-y-2 text-start text-sm">
                <tbody>
                  {upcoming.slice(0, 15).map((a) => (
                    <tr key={a.id} className="bg-ground">
                      <td className="rounded-s-xl px-3 py-2.5 font-medium whitespace-nowrap tabular-nums">{formatInTimeZone(a.startsAt, tz, "EEE dd.MM HH:mm")}</td>
                      <td className="px-3 py-2.5"><Link className="font-medium text-primary underline-offset-4 hover:underline" href={`${base}/appointments/${a.id}`}>{a.patientName}</Link></td>
                      <td className="px-3 py-2.5 text-muted">{a.serviceName}</td>
                      <td className="px-3 py-2.5 text-muted">{a.doctorName}</td>
                      <td className="rounded-e-xl px-3 py-2.5">
                        <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[a.status]}`}>{t(`status.${a.status}` as DictKey)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
