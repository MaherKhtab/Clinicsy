import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { button } from "@/components/ui/button";
import { Card, Segmented } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { localDate, localTime } from "@/lib/time";
import { statusLook } from "@/features/clinic-app/dashboard/appt-status";
import { addDays, addMonths, clock, minutesOf, monthGrid, weekOf, type DayFormat } from "@/features/clinic-app/time";
import { STATUSES, type ApptStatus } from "./query";
import { VIEWS, blocksFor, calHref, shiftOf, type Block, type CalAppt, type CalQuery, type HourRow, type Shift } from "./calendar";
import { CalendarFilters } from "./calendar-filters";

export type CalDoctor = { id: string; name: string };
export type CalItem = CalAppt & { doctorId: string; branchId: string };
type Column = Shift & { id: string; doctorId: string; name: string; day: string; rows: Block[] };
type Ctx = { q: CalQuery; base: string; appBase: string; tz: string; today: string; now: Date; f: DayFormat; book: boolean; href: (c?: Partial<CalQuery>) => string };

const PX = 1.4; // per minute: a quarter hour fits one line, half an hour two
const counted = (a: { status: string }, q: CalQuery) => q.status !== "" || a.status !== "cancelled";

/**
 * The workspace's calendar panel on the real backend: day view as a time grid per doctor (working hours lit,
 * a red line for now, "+" to book), week as a doctor × day matrix (or a time grid for one doctor), month as a day grid.
 */
export function CalendarPanel({ q, base, appBase, tz, today, now, f, book, doctors, branches, hours, appts }: Omit<Ctx, "href"> & {
  doctors: CalDoctor[]; branches: { id: string; name: string }[]; hours: HourRow[]; appts: CalItem[];
}) {
  const t = useTranslations("app");
  const tc = useTranslations("appt.cal");
  const href = (change: Partial<CalQuery> = {}) => calHref(base, q, change);
  const c: Ctx = { q, base, appBase, tz, today, now, f, book, href };
  const day = q.date || today;
  const move = (n: number) => (q.view === "month" ? addMonths(day, n) : addDays(day, q.view === "week" ? n * 7 : n));
  const week = weekOf(day);
  const title = q.view === "day" ? f.full(day) : q.view === "month" ? f.month(day) : `${f.short(week[0] ?? day)} – ${f.short(week.at(-1) ?? day)}`;
  const nav = "grid size-11 place-items-center rounded-full transition-colors hover:bg-sky active:bg-sky";
  const branch = q.branch || undefined;
  const items = appts.filter((a) => (!q.status || a.status === q.status) && (!branch || a.branchId === branch));
  // Doctors are clinic-wide: with a branch chosen, those who work there (own hours there, or none of their own) or have appointments there.
  const shown = doctors.filter((d) => (!q.doctor || d.id === q.doctor)
    && (!branch || hours.some((h) => h.doctorId === d.id && h.branchId === branch) || !hours.some((h) => h.doctorId === d.id) || items.some((a) => a.doctorId === d.id)));
  const column = (d: CalDoctor, on: string, id = d.id): Column => ({ id, doctorId: d.id, name: d.name, day: on, ...shiftOf(hours, d.id, on, branch), rows: blocksFor(items.filter((a) => a.doctorId === d.id), on, tz) });
  const solo = shown.length === 1 ? shown[0] : undefined;

  return (
    <Card id="calendar" aria-labelledby="calendar-title" data-testid="ap-calendar-panel">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 id="calendar-title" className="sr-only">{t("cal.title")}</h2>
        <Segmented label={t("cal.view")} className="w-full sm:w-auto" options={VIEWS.map((v) => ({ href: href({ view: v }), text: t(`cal.${v}`), on: v === q.view }))} />
      </div>
      <CalendarFilters query={q} base={base} doctors={doctors} branches={branches} statuses={STATUSES.map((s) => ({ id: s, name: t(`status.${s}`) }))} />
      <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2">
        <Link scroll={false} href={href({ date: move(-1) })} aria-label={t("cal.prev")} className={nav}><ChevronLeft aria-hidden className="size-5 rtl:-scale-x-100" /></Link>
        <Link scroll={false} href={href({ date: move(1) })} aria-label={t("cal.next")} className={nav}><ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" /></Link>
        <p aria-live="polite" className="mx-2 text-lg font-medium">{title}</p>
        {day !== today && <Link scroll={false} href={href({ date: "" })} className={button("quiet", "rounded-full")}>{t("cal.today")}</Link>}
      </div>
      <div className="mt-3">
        {shown.length === 0 ? (
          <Empty>{t("cal.empty")} <Link scroll={false} href={href({ doctor: "", branch: "", status: "" })} className="text-primary underline underline-offset-4">{t("cal.clear")}</Link></Empty>
        ) : q.view === "day" ? <TimeGrid c={c} cols={shown.map((d) => column(d, day))} />
          : q.view === "month" ? <MonthView c={c} day={day} items={items} />
          : solo ? <TimeGrid c={c} byDay cols={week.map((d) => column(solo, d, d))} />
          : <WeekView c={c} week={week} doctors={shown} items={items} hours={hours} />}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
        {STATUSES.map((s) => {
          const { icon: Icon, box } = statusLook[s];
          return <li key={s} className="flex items-center gap-2"><span aria-hidden className={cn("grid size-6 place-items-center rounded-md", box)}><Icon className="size-4" strokeWidth={1.75} /></span>{t(`status.${s}`)}</li>;
        })}
      </ul>
      <p className="mt-2 text-sm text-muted">{tc("hours")}</p>
    </Card>
  );
}

/** Day bounds: the widest shift and appointments, never less than 08:00 to 17:00. */
function bounds(cols: Column[]) {
  const from = Math.min(480, ...cols.map((x) => x.shift?.[0] ?? 480), ...cols.flatMap((x) => x.rows.map((r) => r.start)));
  const to = Math.max(1020, ...cols.map((x) => x.shift?.[1] ?? 1020), ...cols.flatMap((x) => x.rows.map((r) => r.start + r.duration)));
  return [Math.floor(from / 60) * 60, Math.min(1440, Math.ceil(to / 60) * 60)] as const;
}

/** Doctor columns for one day, or the days of the week for one doctor. */
function TimeGrid({ c, cols, byDay }: { c: Ctx; cols: Column[]; byDay?: boolean }) {
  const t = useTranslations("app");
  const tc = useTranslations("appt.cal");
  const [from, to] = bounds(cols);
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60);
  const nowAt = minutesOf(localTime(c.now, c.tz));
  const showNow = cols.some((x) => x.day === c.today) && nowAt > from && nowAt < to;
  const y = (m: number) => (m - from) * PX;
  const width = byDay ? 8.5 : 10;
  const state = (x: Column) => (x.unset ? t("cal.unset") : x.shift ? <bdi dir="ltr" className="tabular-nums">{clock(x.shift[0])} – {clock(x.shift[1])}</bdi> : t("cal.off"));
  return (
    <div tabIndex={0} role="region" aria-label={t("cal.scroll")} className="overflow-x-auto rounded-2xl focus-visible:-outline-offset-2" data-testid="cal-grid">
      <div className="grid" style={{ gridTemplateColumns: `3.5rem repeat(${cols.length}, minmax(${width}rem, 1fr))`, minWidth: `${3.5 + cols.length * width}rem` }}>
        <span className="sticky start-0 z-20 bg-paper" />
        {cols.map((x) => (
          <div key={x.id} className="flex items-start justify-between gap-1 px-2 pb-2 leading-tight">
            <p id={`col-${x.id}`} className="min-w-0">
              {byDay ? <Link scroll={false} href={c.href({ view: "day", date: x.day })} className={cn("block rounded-md font-medium underline-offset-4 hover:underline", x.day === c.today && "text-primary")}>{c.f.dowShort(x.day)} <span className="block text-sm font-normal">{c.f.short(x.day)}</span></Link> : <bdi className="block font-medium">{x.name}</bdi>}
              <span className="text-sm whitespace-nowrap text-muted">{state(x)}</span>
            </p>
            {c.book && x.shift && x.day >= c.today && (
              <Link href={`${c.appBase}/appointments/new?doctor=${x.doctorId}&day=${x.day}`} aria-label={tc("addFor", { doctor: x.name, day: c.f.long(x.day) })} title={tc("add")} className="-mt-1 grid size-11 shrink-0 place-items-center rounded-full text-primary transition-colors hover:bg-sky"><Plus aria-hidden className="size-5" /></Link>
            )}
          </div>
        ))}
        <div aria-hidden className="sticky start-0 z-20 bg-paper" style={{ height: y(to) }}>
          {hours.map((h) => <span key={h} className={cn("absolute start-0 text-sm text-muted tabular-nums", h > from && "-translate-y-1/2", showNow && Math.abs(h - nowAt) < 12 && "invisible")} style={{ top: y(h) }}>{clock(h)}</span>)}
          {showNow && <span className="absolute start-0 z-10 -translate-y-1/2 rounded-md bg-danger px-1 text-xs leading-5 text-paper tabular-nums" style={{ top: y(nowAt) }}>{clock(nowAt)}</span>}
        </div>
        {cols.map((x) => (
          <ol key={x.id} aria-labelledby={`col-${x.id}`} className="relative border-s border-line/60 bg-ground" style={{ height: y(to) }}>
            {x.shift && <li aria-hidden role="presentation" className="absolute inset-x-0 bg-paper" style={{ top: y(x.shift[0]), height: (x.shift[1] - x.shift[0]) * PX }} />}
            {hours.map((h) => h > from && <li key={h} aria-hidden role="presentation" className="absolute inset-x-0 border-t border-line/40" style={{ top: y(h) }} />)}
            {x.rows.map((r) => {
              const { icon: Icon, box } = statusLook[r.status];
              const label = t("cal.block", { time: clock(r.start), service: r.service, patient: r.patient, status: t(`status.${r.status}`) });
              return (
                <li key={r.id} className="absolute p-px" style={{ top: y(r.start), height: r.duration * PX, insetInlineStart: `calc(.25rem + ${(r.lane / r.of) * 100}% * .96)`, width: `calc((100% - .5rem) / ${r.of})` }}>
                  <Link href={`${c.appBase}/appointments/${r.id}`} aria-label={label} title={label} className={cn("block size-full overflow-hidden rounded-lg px-2 text-[.8125rem] leading-[1.15rem] transition-[filter] hover:brightness-95 focus-visible:-outline-offset-2", box, r.status === "cancelled" && "line-through")}>
                    <span className="flex items-center gap-1 font-medium"><Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2} /><span className="tabular-nums">{clock(r.start)}</span> <bdi className="truncate">{r.patient}</bdi></span>
                    {r.duration >= 30 && <span className="block truncate"><bdi>{r.service}</bdi></span>}
                  </Link>
                </li>
              );
            })}
            {showNow && x.day === c.today && <li aria-hidden role="presentation" className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-danger" style={{ top: y(nowAt) }} />}
          </ol>
        ))}
      </div>
    </div>
  );
}

/** A row per doctor and a cell per day: the count, and a strip of the working day (08:00–18:00) with each appointment marked. */
function WeekView({ c, week, doctors, items, hours }: { c: Ctx; week: string[]; doctors: CalDoctor[]; items: CalItem[]; hours: HourRow[] }) {
  const t = useTranslations("app.cal");
  const dayOf = (a: CalItem) => localDate(a.startsAt, c.tz);
  return (
    <div tabIndex={0} role="region" aria-label={t("scroll")} className="overflow-x-auto rounded-2xl focus-visible:-outline-offset-2" data-testid="cal-week">
      <table className="w-full min-w-[54rem] table-fixed border-separate border-spacing-0">
        <thead>
          <tr>
            <th className="sticky start-0 z-10 w-36 bg-paper"><span className="sr-only">{t("doctor")}</span></th>
            {week.map((d) => {
              const list = items.filter((a) => dayOf(a) === d);
              const n = list.filter((a) => counted(a, c.q)).length;
              return (
                <th key={d} scope="col" className="px-1 pb-2 text-start align-top font-normal">
                  <Link scroll={false} href={c.href({ view: "day", date: d })} aria-label={t("dayLabel", { day: c.f.long(d), n, p: list.filter((a) => a.status === "pending").length })} className={cn("block rounded-xl px-2 py-1.5 transition-colors hover:bg-sky", d === c.today && "bg-sky")}>
                    <span className="block">{c.f.dowShort(d)} <span className="block text-sm text-muted">{c.f.short(d)}</span></span>
                    <span className="text-xl font-semibold tabular-nums">{n}</span>
                  </Link>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {doctors.map((doc) => (
            <tr key={doc.id}>
              <th scope="row" className="sticky start-0 z-10 border-t border-line/50 bg-paper py-3 pe-3 text-start leading-tight font-medium"><bdi>{doc.name}</bdi></th>
              {week.map((d) => {
                const shift = shiftOf(hours, doc.id, d, c.q.branch || undefined);
                const list = items.filter((a) => a.doctorId === doc.id && dayOf(a) === d && counted(a, c.q));
                return (
                  <td key={d} className="border-t border-line/50 px-1 py-2">
                    {!shift.shift && list.length === 0 ? <span className="block rounded-lg px-2 py-2 text-sm text-muted">{shift.unset ? t("unset") : t("off")}</span> : (
                      <Link scroll={false} href={c.href({ view: "day", date: d, doctor: doc.id })} aria-label={t("cell", { doctor: doc.name, day: c.f.long(d), n: list.length })} className="block rounded-xl px-2 py-1.5 transition-colors hover:bg-sky/50 active:bg-sky">
                        <span className="block font-semibold tabular-nums">{list.length}</span>
                        <span aria-hidden className="relative mt-1 block h-5 overflow-hidden rounded-sm bg-ground">
                          {list.map((a) => {
                            const start = minutesOf(localTime(a.startsAt, c.tz));
                            const dur = Math.round((a.endsAt.getTime() - a.startsAt.getTime()) / 60000);
                            return <span key={a.id} className={cn("absolute inset-y-0 rounded-[2px]", statusLook[a.status as ApptStatus].mark)} style={{ insetInlineStart: `${((start - 480) / 600) * 100}%`, width: `calc(${(dur / 600) * 100}% - 1px)` }} />;
                          })}
                        </span>
                      </Link>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MonthView({ c, day, items }: { c: Ctx; day: string; items: CalItem[] }) {
  const t = useTranslations("app.cal");
  const days = monthGrid(day);
  return (
    <div data-testid="cal-month">
      <div aria-hidden className="grid grid-cols-7 gap-1 pb-1 text-center text-sm text-muted sm:gap-2">
        {days.slice(0, 7).map((d) => <span key={d} className="truncate">{c.f.dowShort(d)}</span>)}
      </div>
      <ol className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((d) => {
          const list = items.filter((a) => localDate(a.startsAt, c.tz) === d);
          const n = (s: ApptStatus) => list.filter((a) => a.status === s).length;
          const shown = list.filter((a) => counted(a, c.q)).length;
          const parts = (["completed", "confirmed", "pending", "no_show", "cancelled"] as const).map((s) => [s, n(s)] as const);
          return (
            <li key={d}>
              <Link scroll={false} href={c.href({ view: "day", date: d })} aria-label={t("dayLabel", { day: c.f.long(d), n: shown, p: n("pending") })} aria-current={d === c.today ? "date" : undefined}
                className={cn("flex min-h-16 flex-col rounded-xl p-1.5 transition-colors hover:bg-sky/60 active:bg-sky sm:min-h-22 sm:p-2.5", d === c.today ? "bg-sky" : "bg-ground", d.slice(0, 7) !== day.slice(0, 7) && "opacity-55")}>
                <span className="text-sm text-muted tabular-nums">{Number(d.slice(8))}</span>
                {shown > 0 && (
                  <>
                    <span className="mt-auto text-lg leading-none font-semibold tabular-nums sm:text-2xl">{shown}</span>
                    <span aria-hidden className="mt-1.5 flex h-1.5 gap-px overflow-hidden rounded-full">
                      {parts.map(([s, k]) => k > 0 && (s !== "cancelled" || c.q.status) && <span key={s} className={statusLook[s].mark} style={{ flex: k }} />)}
                    </span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
