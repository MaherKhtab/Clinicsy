import Link from "next/link";
import { Badge, Card, EmptyState, NoPermission, PageHeader, STATUS_TONE } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { listAppointments, searchAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/doctors/service";
import { addDaysISO, DATE_RE, formatInTimeZone, formatLocal, localDate, weekdayOf, zonedToUtc } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "@/app/app/[clinic]/_page";

type SP = { date?: string; view?: string; doctor?: string; q?: string };

/** Monday of the week containing `date` (ISO weeks, as used in DE/EU). */
function mondayOf(date: string) {
  const wd = weekdayOf(date);
  return addDaysISO(date, wd === 0 ? -6 : 1 - wd);
}

export default async function AppointmentsPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<SP> }) {
  const { ctx, t, i18n, base } = await pageContext(params);
  if (!can(ctx, "appointments.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const sp = await searchParams;
  const view = sp.view === "week" ? "week" : "day";
  const date = sp.date && DATE_RE.test(sp.date) ? sp.date : localDate(new Date(), tz);
  const doctors = (await listDoctors(ctx)).filter((d) => d.isActive && (ctx.roleKey !== "doctor" || d.id === ctx.doctorId));
  const doctorFilter = sp.doctor && doctors.some((d) => d.id === sp.doctor) ? sp.doctor : undefined;
  const q = sp.q?.trim() ?? "";

  const start = view === "week" ? mondayOf(date) : date;
  const days = view === "week" ? Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)) : [date];
  const from = zonedToUtc(start, "00:00", tz);
  const to = zonedToUtc(addDaysISO(start, days.length), "00:00", tz);
  const [appts, results] = await Promise.all([
    listAppointments(ctx, { from, to, doctorId: doctorFilter }),
    q.length >= 2 ? searchAppointments(ctx, q) : Promise.resolve(null),
  ]);

  const qs = (over: Partial<SP>) => {
    const p = new URLSearchParams();
    const merged = { view, date, doctor: doctorFilter, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `?${p}`;
  };
  const step = view === "week" ? 7 : 1;
  const dayFmt = new Intl.DateTimeFormat(i18n.intl, { timeZone: tz, weekday: "short", day: "2-digit", month: "2-digit" });
  const columns = doctorFilter ? doctors.filter((d) => d.id === doctorFilter) : doctors;

  const apptCard = (a: (typeof appts)[number], showDoctor: boolean) => (
    <Link key={a.id} href={`${base}/appointments/${a.id}`} className={`block rounded border p-2 text-sm hover:border-teal-600 ${a.status === "cancelled" ? "opacity-50" : ""}`}>
      <div className="flex justify-between gap-2">
        <strong>{formatInTimeZone(a.startsAt, tz, "HH:mm")}–{formatInTimeZone(a.endsAt, tz, "HH:mm")}</strong>
        <Badge tone={STATUS_TONE[a.status]}>{t(`status.${a.status}` as DictKey)}</Badge>
      </div>
      <div>{a.patientName}</div>
      <div className="text-slate-500">{a.serviceName}{showDoctor ? ` · ${a.doctorName}` : ""}</div>
    </Link>
  );

  return (
    <>
      <PageHeader
        title={t("nav.appointments")}
        subtitle={view === "week"
          ? `${dayFmt.format(zonedToUtc(days[0]!, "12:00", tz))} – ${dayFmt.format(zonedToUtc(days[6]!, "12:00", tz))}`
          : new Intl.DateTimeFormat(i18n.intl, { timeZone: tz, dateStyle: "full" }).format(zonedToUtc(date, "12:00", tz))}
        actions={can(ctx, "appointments.create") ? <Link className="btn-primary" href={`${base}/appointments/new?date=${date}`}>{t("appt.new")}</Link> : null}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex overflow-hidden rounded-md border border-slate-300" role="group">
          <Link href={qs({ view: "day" })} aria-current={view === "day" ? "page" : undefined} className={`px-3 py-2 text-sm ${view === "day" ? "bg-slate-800 text-white" : "bg-white"}`}>{t("appt.day")}</Link>
          <Link href={qs({ view: "week" })} aria-current={view === "week" ? "page" : undefined} className={`px-3 py-2 text-sm ${view === "week" ? "bg-slate-800 text-white" : "bg-white"}`}>{t("appt.week")}</Link>
        </div>
        <Link className="btn-secondary" href={qs({ date: addDaysISO(date, -step) })}>{t(view === "week" ? "appt.prevWeek" : "appt.prev")}</Link>
        <Link className="btn-secondary" href={qs({ date: undefined })}>{t("appt.today")}</Link>
        <Link className="btn-secondary" href={qs({ date: addDaysISO(date, step) })}>{t(view === "week" ? "appt.nextWeek" : "appt.next")}</Link>
        {doctors.length > 1 && (
          <form className="flex gap-2">
            <input type="hidden" name="view" value={view} />
            <input type="hidden" name="date" value={date} />
            <select name="doctor" defaultValue={doctorFilter ?? ""} className="input" aria-label={t("appt.doctor")}>
              <option value="">{t("appt.allDoctors")}</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.displayName}</option>)}
            </select>
            <button className="btn-secondary">{t("common.search")}</button>
          </form>
        )}
        <form className="ms-auto flex gap-2" role="search">
          <input name="q" defaultValue={q} minLength={2} maxLength={100} placeholder={t("appt.searchHint")} className="input w-72" />
          <button className="btn-secondary">{t("common.search")}</button>
        </form>
      </div>

      {results && (
        <Card title={`${t("common.search")}: “${q}”`} className="mb-4">
          {results.length === 0 ? <EmptyState text={t("state.empty")} /> : (
            <table className="table" data-testid="search-results">
              <tbody>
                {results.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{formatLocal(r.startsAt, tz, i18n.intl)}</td>
                    <td><Link className="btn-link" href={`${base}/appointments/${r.id}`}>{r.patientName}</Link></td>
                    <td>{r.serviceName}</td><td>{r.doctorName}</td>
                    <td><Badge tone={STATUS_TONE[r.status]}>{t(`status.${r.status}` as DictKey)}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {view === "day" ? (
        appts.length === 0 ? <EmptyState text={t("state.empty")} /> : (
          <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(columns.length, 1)}, minmax(220px, 1fr))` }} data-testid="calendar">
            {columns.map((d) => (
              <div key={d.id} className="card">
                <h2 className="mb-3 font-medium">{d.title ? `${d.title} ` : ""}{d.displayName}</h2>
                <div className="space-y-2">{appts.filter((a) => a.doctorId === d.id).map((a) => apptCard(a, false))}</div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="grid gap-3 overflow-x-auto" style={{ gridTemplateColumns: "repeat(7, minmax(150px, 1fr))" }} data-testid="calendar-week">
          {days.map((d) => {
            const items = appts.filter((a) => localDate(a.startsAt, tz) === d);
            return (
              <div key={d} className={`card p-3 ${d === localDate(new Date(), tz) ? "ring-2 ring-teal-600" : ""}`}>
                <Link href={qs({ view: "day", date: d })} className="mb-2 block text-sm font-medium hover:underline">{dayFmt.format(zonedToUtc(d, "12:00", tz))}</Link>
                <div className="space-y-2">
                  {items.length === 0 ? <p className="text-xs text-slate-400">—</p> : items.map((a) => apptCard(a, !doctorFilter))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
