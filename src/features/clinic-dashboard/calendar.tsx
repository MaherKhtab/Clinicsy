import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { button, field } from "@/components/ui/button";
import { Card, Segmented } from "@/components/ui/fernly";
import { cn } from "@/lib/utils";
import { addDaysISO, localDate } from "@/lib/time";
import { VIEWS, type View } from "@/modules/dashboard/compute";
import { dashHref, type DashQuery, type Formats, type T } from "./format";
import { STATUSES, statusLook, type ApptStatus } from "./status";

export type CalAppt = { id: string; startsAt: Date; status: string; patient: string; serviceName: string; doctorName: string };

type Props = {
  t: T; f: Formats; base: string; q: DashQuery; tz: string; today: string; days: string[]; appts: CalAppt[];
  doctors: { id: string; name: string }[] | null; branches: { id: string; name: string }[] | null; className?: string;
  /** page the calendar links stay on: the dashboard by default, or the appointments calendar */
  path?: string;
};

/** Moves the calendar anchor one day, week or month. */
export function shiftAnchor(view: View, date: string, step: 1 | -1): string {
  if (view === "day") return addDaysISO(date, step);
  if (view === "week") return addDaysISO(date, 7 * step);
  const [y, m] = date.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + step, 1));
  return d.toISOString().slice(0, 10);
}

const MONTH_SHOWN = 3;

function Chip({ a, f, t, base, wide }: { a: CalAppt; f: Formats; t: T; base: string; wide?: boolean }) {
  const { icon: Icon, box } = statusLook[a.status as ApptStatus] ?? statusLook.pending;
  return (
    <Link
      href={`${base}/appointments/${a.id}`}
      aria-label={`${f.time(a.startsAt)} ${a.patient}, ${a.serviceName}, ${a.doctorName}: ${t(`status.${a.status as ApptStatus}`)}`}
      className={cn("flex min-w-0 items-start gap-1.5 rounded-lg px-2 py-1.5 text-sm leading-snug transition-opacity hover:opacity-80", box, a.status === "cancelled" && "line-through decoration-1")}
    >
      <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
      <span className="min-w-0">
        <span className="font-semibold tabular-nums">{f.time(a.startsAt)}</span>{" "}
        <bdi className="font-medium">{a.patient}</bdi>
        {wide && <span className="block truncate opacity-80"><bdi>{a.serviceName}</bdi> · <bdi>{a.doctorName}</bdi></span>}
      </span>
    </Link>
  );
}

/** Blueprint 3.1 §4: day, week and month views with doctor, branch and status filters. */
export function CalendarPanel({ t, f, base, q, tz, today, days, appts, doctors, branches, className, path = "/dashboard" }: Props) {
  const go = (patch: Partial<DashQuery>) => dashHref(base, q, patch, "#calendar", path);
  const byDay = new Map<string, CalAppt[]>(days.map((d) => [d, []]));
  for (const a of appts) byDay.get(localDate(a.startsAt, tz))?.push(a);
  const anchorMonth = q.date.slice(0, 7);
  const title = q.view === "month" ? f.month(q.date) : q.view === "day" ? f.long(q.date) : `${f.short(days[0]!)} – ${f.short(days.at(-1)!)}`;
  const nav = "grid size-11 place-items-center rounded-full ring-1 ring-line/60 transition-colors hover:bg-sky";

  return (
    <Card id="calendar" aria-labelledby="calendar-title" className={cn("scroll-mt-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 id="calendar-title" className="text-lg font-semibold">{t("dash.calendar.title")}</h2>
          <span className="text-muted">·</span>
          <p className="truncate font-medium" aria-live="polite">{title}</p>
        </div>
        <Segmented
          label={t("dash.calendar.title")}
          className="w-full @min-[40rem]:w-80"
          options={VIEWS.map((v) => ({ href: go({ view: v }), text: t(`dash.view.${v}`), on: v === q.view }))}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={go({ date: shiftAnchor(q.view, q.date, -1) })} aria-label={t("dash.cal.prev")} className={nav}><ChevronLeft aria-hidden className="size-5 rtl:-scale-x-100" /></Link>
          <Link href={go({ date: today })} className={button("quiet", "min-h-11 rounded-full px-4")}>{t("dash.cal.today")}</Link>
          <Link href={go({ date: shiftAnchor(q.view, q.date, 1) })} aria-label={t("dash.cal.next")} className={nav}><ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" /></Link>
        </div>
        <form method="get" action={`${base}${path}#calendar`} className="flex flex-wrap items-end gap-2">
          {q.range !== "today" && <input type="hidden" name="range" value={q.range} />}
          <input type="hidden" name="view" value={q.view} />
          <input type="hidden" name="date" value={q.date} />
          {doctors && doctors.length > 1 && (
            <label className="grid gap-1 text-sm text-muted">{t("dash.filter.doctor")}
              <select name="doctor" defaultValue={q.doctor} className={cn(field, "w-auto")}>
                <option value="">{t("dash.filter.all")}</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
          )}
          {branches && branches.length > 1 && (
            <label className="grid gap-1 text-sm text-muted">{t("dash.filter.branch")}
              <select name="branch" defaultValue={q.branch} className={cn(field, "w-auto")}>
                <option value="">{t("dash.filter.all")}</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
          )}
          <label className="grid gap-1 text-sm text-muted">{t("dash.filter.status")}
            <select name="status" defaultValue={q.status} className={cn(field, "w-auto")}>
              <option value="">{t("dash.filter.all")}</option>
              {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </select>
          </label>
          <button type="submit" className={button("primary", "min-h-11 rounded-full px-5")}>{t("dash.filter.apply")}</button>
        </form>
      </div>

      {q.view === "day" ? (
        <ol className="mt-5 grid gap-2">
          {(byDay.get(q.date) ?? []).length === 0
            ? <li className="rounded-2xl bg-ground px-4 py-6 text-center text-muted">{t("dash.cal.empty")}</li>
            : byDay.get(q.date)!.map((a) => <li key={a.id}><Chip a={a} f={f} t={t} base={base} wide /></li>)}
        </ol>
      ) : (
        <div className={cn("mt-5", q.view === "month" && "overflow-x-auto")}>
          {/* Week: one row of seven days from 48rem, stacked days below. Month: always seven columns, scrolls when narrow. */}
          <ol className={cn("grid gap-1.5", q.view === "week" ? "@min-[48rem]:grid-cols-7" : "min-w-[36rem] grid-cols-7")}>
            {days.slice(0, 7).map((d) => <li key={`h${d}`} aria-hidden className={cn("pb-1 text-center text-sm text-muted", q.view === "week" && "hidden @min-[48rem]:block")}>{f.dow(d)}</li>)}
            {days.map((d) => {
              const list = byDay.get(d) ?? [];
              const out = q.view === "month" && d.slice(0, 7) !== anchorMonth;
              const shown = q.view === "month" ? list.slice(0, MONTH_SHOWN) : list;
              return (
                <li key={d} aria-label={f.long(d)} className={cn("flex min-w-0 flex-col gap-1 rounded-xl p-1.5", q.view === "week" ? "bg-ground @min-[48rem]:min-h-40" : "min-h-24 bg-ground/70", out && "opacity-50")}>
                  <Link
                    href={go({ view: "day", date: d })}
                    aria-current={d === today ? "date" : undefined}
                    className="flex items-center gap-2 self-start rounded-full text-sm"
                  >
                    <span className={cn("grid size-8 place-items-center rounded-full tabular-nums hover:bg-sky", d === today && "bg-primary font-semibold text-on-primary hover:bg-primary")}>{f.dayNum(d)}</span>
                    {q.view === "week" && <span aria-hidden className="text-muted @min-[48rem]:hidden">{f.dow(d)}</span>}
                  </Link>
                  {shown.map((a) => <Chip key={a.id} a={a} f={f} t={t} base={base} />)}
                  {list.length > shown.length && (
                    <Link href={go({ view: "day", date: d })} className="px-1 text-sm text-primary hover:underline">
                      {t("dash.cal.more", { n: list.length - shown.length })}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </Card>
  );
}
