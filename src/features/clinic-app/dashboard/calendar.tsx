import { ChevronLeft, ChevronRight, Clock, Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { button } from "@/components/ui/button";
import { Card, Segmented } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { column, dayColumns, monthDays, todayOf, weekMatrix, type CalFilter, type Column } from "../compute";
import { statuses, type Workspace } from "../contract";
import { dashboardHref, views, type DashboardQuery } from "../query";
import { addDays, addMonths, clock, minutesOf, monthGrid, weekOf, type DayFormat } from "../time";
import { clockChange } from "../zone";
import { statusLook } from "./appt-status";
import { CalendarFilters } from "./calendar-filters";

type Href = (change?: Partial<DashboardQuery>) => string;
type ViewProps = { w: Workspace; day: string; href: Href; f: DayFormat; filter: CalFilter; book: boolean };
const PX = 1.4; // لكل دقيقة: ربع ساعة يتسع لسطر، ونصفها لسطرين

/** base: الصفحة التي تبقى فيها الروابط. التقويم نفسه في الرئيسية وفي صفحة المواعيد. */
export function CalendarPanel({ w, query, f, base, book, className }: { w: Workspace; query: DashboardQuery; f: DayFormat; base?: string; book: boolean; className?: string }) {
  const t = useTranslations("app");
  const appt = useTranslations("appt.cal");
  const today = todayOf(w);
  const known = (list: { id: string }[], id: string) => (list.some((x) => x.id === id) ? id : "");
  const filter: CalFilter = { doctor: known(w.doctors, query.doctor), branch: known(w.branches, query.branch), status: query.status };
  const q: DashboardQuery = { ...query, ...filter };
  const href: Href = (change) => dashboardHref(q, change, "", base);
  const day = q.date || today;
  const move = (n: number) => (q.view === "month" ? addMonths(day, n) : addDays(day, q.view === "week" ? n * 7 : n));
  const week = weekOf(day);
  const title = q.view === "day" ? f.full(day) : q.view === "month" ? f.month(day) : `${f.short(week[0] ?? day)} – ${f.short(week.at(-1) ?? day)}`;
  const nav = "grid size-11 place-items-center rounded-full transition-colors hover:bg-sky active:bg-sky";
  const props: ViewProps = { w, day, href, f, filter, book };
  const doctors = w.doctors.filter((d) => (!filter.doctor || d.id === filter.doctor) && (!filter.branch || d.branchId === filter.branch));
  const solo = doctors.length === 1 ? doctors[0] : undefined;
  const shown = q.view === "day" ? [day] : q.view === "week" ? week : monthGrid(day).filter((d) => d.slice(0, 7) === day.slice(0, 7));
  const shifts = shown.map((d) => ({ d, change: clockChange(d, w.timeZone) })).filter((x) => x.change);

  return (
    <Card id="calendar" aria-labelledby="calendar-title" className={cn("scroll-mt-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 id="calendar-title" className={cn("text-lg font-semibold", base && "sr-only")}>{t("cal.title")}</h2>
        <Segmented label={t("cal.view")} className="w-full sm:w-auto" options={views.map((v) => ({ href: href({ view: v }), text: t(`cal.${v}`), on: v === q.view }))} />
      </div>
      <CalendarFilters
        query={q}
        base={base}
        doctors={w.doctors.map(({ id, name }) => ({ id, name }))}
        branches={w.branches}
        statuses={statuses.map((s) => ({ id: s, name: t(`status.${s}`) }))}
      />
      <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2">
        <Link scroll={false} href={href({ date: move(-1) })} aria-label={t("cal.prev")} className={nav}><ChevronLeft aria-hidden className="size-5 rtl:-scale-x-100" /></Link>
        <Link scroll={false} href={href({ date: move(1) })} aria-label={t("cal.next")} className={nav}><ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" /></Link>
        <p aria-live="polite" className="mx-2 text-lg font-medium">{title}</p>
        {day !== today && <Link scroll={false} href={href({ date: "" })} className={button("quiet", "rounded-full")}>{t("cal.today")}</Link>}
      </div>
      {shifts.map(({ d, change }) => (
        <p key={d} className="mt-3 flex items-center gap-3 rounded-2xl bg-warn px-4 py-3 text-warn-ink"><Clock aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />{appt(change > 0 ? "spring" : "autumn", { day: f.long(d) })}</p>
      ))}
      <div className="mt-3">
        {doctors.length === 0 ? (
          <Empty>{t("cal.empty")} <Link scroll={false} href={href({ doctor: "", branch: "", status: "" })} className="text-primary underline underline-offset-4">{t("cal.clear")}</Link></Empty>
        ) : q.view === "day" ? <TimeGrid {...props} cols={dayColumns(w, day, filter)} />
          : q.view === "month" ? <MonthView {...props} />
          : solo ? <TimeGrid {...props} byDay cols={week.map((d) => column(w, d, solo.id, filter))} />
          : <WeekView {...props} />}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
        {statuses.map((s) => {
          const { icon: Icon, box } = statusLook[s];
          return <li key={s} className="flex items-center gap-2"><span aria-hidden className={cn("grid size-6 place-items-center rounded-md", box)}><Icon className="size-4" strokeWidth={1.75} /></span>{t(`status.${s}`)}</li>;
        })}
      </ul>
      <p className="mt-2 text-sm text-muted">{appt("hours")}</p>
    </Card>
  );
}

/** حدود اليوم: أوسع دوام، ولا يقل عن 8 إلى 17. */
function bounds(cols: Column[]) {
  const from = Math.min(480, ...cols.map((c) => c.shift?.[0] ?? 480), ...cols.flatMap((c) => c.rows.map((r) => r.start)));
  const to = Math.max(1020, ...cols.map((c) => c.shift?.[1] ?? 1020), ...cols.flatMap((c) => c.rows.map((r) => r.start + r.duration)));
  return [Math.floor(from / 60) * 60, Math.ceil(to / 60) * 60] as const;
}

/** أعمدة الأطباء ليوم واحد، أو أيام الأسبوع لطبيب واحد. */
function TimeGrid({ w, href, f, cols, book, byDay }: ViewProps & { cols: Column[]; byDay?: boolean }) {
  const t = useTranslations("app");
  const appt = useTranslations("appt.cal");
  const today = todayOf(w);
  const [from, to] = bounds(cols);
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60);
  const nowAt = minutesOf(w.now.slice(11));
  const showNow = cols.some((c) => c.day === today) && nowAt > from && nowAt < to;
  const y = (m: number) => (m - from) * PX;
  const width = byDay ? 8.5 : 10;
  const state = (c: Column) => (c.unset ? t("cal.unset") : c.leave ? appt(c.leave) : c.shift ? <bdi dir="ltr" className="tabular-nums">{clock(c.shift[0])} – {clock(c.shift[1])}</bdi> : t("cal.off"));
  return (
    <div tabIndex={0} role="region" aria-label={t("cal.scroll")} className="overflow-x-auto rounded-2xl focus-visible:-outline-offset-2">
      <div className="grid" style={{ gridTemplateColumns: `3.5rem repeat(${cols.length}, minmax(${width}rem, 1fr))`, minWidth: `${3.5 + cols.length * width}rem` }}>
        <span className="sticky start-0 z-20 bg-paper" />
        {cols.map((c) => (
          <div key={c.id} className="flex items-start justify-between gap-1 px-2 pb-2 leading-tight">
            <p id={`col-${c.id}`} className="min-w-0">
              {byDay ? <Link scroll={false} href={href({ view: "day", date: c.day })} className={cn("block rounded-md font-medium underline-offset-4 hover:underline", c.day === today && "text-primary")}>{f.dowShort(c.day)} <span className="block text-sm font-normal">{f.short(c.day)}</span></Link> : <bdi className="block font-medium">{c.name}</bdi>}
              <span className="text-sm whitespace-nowrap text-muted">{state(c)}</span>
            </p>
            {book && c.shift && c.day >= today && <Link href={`/workspace/appointments/new?doctor=${c.doctorId}&day=${c.day}`} aria-label={appt("addFor", { doctor: c.name, day: f.long(c.day) })} title={appt("add")} className="-mt-1 grid size-11 shrink-0 place-items-center rounded-full text-primary transition-colors hover:bg-sky"><Plus aria-hidden className="size-5" /></Link>}
          </div>
        ))}
        <div aria-hidden className="sticky start-0 z-20 bg-paper" style={{ height: y(to) }}>
          {hours.map((h) => <span key={h} className={cn("absolute start-0 text-sm text-muted tabular-nums", h > from && "-translate-y-1/2", showNow && Math.abs(h - nowAt) < 12 && "invisible")} style={{ top: y(h) }}>{clock(h)}</span>)}
          {showNow && <span className="absolute start-0 z-10 -translate-y-1/2 rounded-md bg-danger px-1 text-xs leading-5 text-paper tabular-nums" style={{ top: y(nowAt) }}>{clock(nowAt)}</span>}
        </div>
        {cols.map((c) => (
          <ol key={c.id} aria-labelledby={`col-${c.id}`} className={cn("relative border-s border-line/60 bg-ground", c.leave && "hatch-soft")} style={{ height: y(to) }}>
            {c.shift && <li aria-hidden role="presentation" className="absolute inset-x-0 bg-paper" style={{ top: y(c.shift[0]), height: (c.shift[1] - c.shift[0]) * PX }} />}
            {hours.map((h) => h > from && <li key={h} aria-hidden role="presentation" className="absolute inset-x-0 border-t border-line/40" style={{ top: y(h) }} />)}
            {c.rows.map((r) => {
              const { icon: Icon, box } = statusLook[r.status];
              const label = t("cal.block", { time: clock(r.start), service: r.service, patient: r.patient, status: t(`status.${r.status}`) });
              return (
                <li key={r.id} className="absolute p-px" style={{ top: y(r.start), height: r.duration * PX, insetInlineStart: `calc(.25rem + ${(r.lane / r.of) * 100}% * .96)`, width: `calc((100% - .5rem) / ${r.of})` }}>
                  <Link href={`/workspace/appointments/${r.id}`} aria-label={label} title={label} className={cn("block size-full overflow-hidden rounded-lg px-2 text-[.8125rem] leading-[1.15rem] transition-[filter] hover:brightness-95 focus-visible:-outline-offset-2", box, r.status === "cancelled" && "line-through")}>
                    <span className="flex items-center gap-1 font-medium"><Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2} /><span className="tabular-nums">{clock(r.start)}</span> <bdi className="truncate">{r.patient}</bdi></span>
                    {r.duration >= 30 && <span className="block truncate"><bdi>{r.service}</bdi></span>}
                  </Link>
                </li>
              );
            })}
            {showNow && c.day === today && <li aria-hidden role="presentation" className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-danger" style={{ top: y(nowAt) }} />}
          </ol>
        ))}
      </div>
    </div>
  );
}

/** صف لكل طبيب وخانة لكل يوم. الشريط يوم العمل نفسه، وكل علامة موعد في مكانه. */
function WeekView({ w, day, href, f, filter }: ViewProps) {
  const t = useTranslations("app.cal");
  const appt = useTranslations("appt.cal");
  const { days, rows } = weekMatrix(w, day, filter);
  const today = todayOf(w);
  return (
    <div tabIndex={0} role="region" aria-label={t("scroll")} className="overflow-x-auto rounded-2xl focus-visible:-outline-offset-2">
      <table className="w-full min-w-[54rem] table-fixed border-separate border-spacing-0">
        <thead>
          <tr>
            <th className="sticky start-0 z-10 w-36 bg-paper"><span className="sr-only">{t("doctor")}</span></th>
            {days.map((d) => (
              <th key={d.day} scope="col" className="px-1 pb-2 text-start align-top font-normal">
                <Link scroll={false} href={href({ view: "day", date: d.day })} aria-label={t("dayLabel", { day: f.long(d.day), n: d.shown, p: d.pending })} className={cn("block rounded-xl px-2 py-1.5 transition-colors hover:bg-sky", d.day === today && "bg-sky")}>
                  <span className="block">{f.dowShort(d.day)} <span className="block text-sm text-muted">{f.short(d.day)}</span></span>
                  <span className="text-xl font-semibold tabular-nums">{d.shown}</span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className="sticky start-0 z-10 border-t border-line/50 bg-paper py-3 pe-3 text-start leading-tight font-medium"><bdi>{r.name}</bdi></th>
              {r.unset ? <td colSpan={7} className="border-t border-line/50 px-3 py-3 text-muted">{t("unset")}</td> : r.cells.map((c, i) => (
                <td key={c.day} className="border-t border-line/50 px-1 py-2">
                  {(!c.shift || c.leave) && !c.shown ? <span className={cn("block rounded-lg px-2 py-2 text-sm text-muted", c.leave && "hatch-soft")}>{c.leave ? appt(days[i]?.holiday ? "holiday" : "leave") : t("off")}</span> : (
                    <Link scroll={false} href={href({ view: "day", date: c.day, doctor: r.id })} aria-label={t("cell", { doctor: r.name, day: f.long(c.day), n: c.shown })} className="block rounded-xl px-2 py-1.5 transition-colors hover:bg-sky/50 active:bg-sky">
                      <span className="block font-semibold tabular-nums">{c.shown}</span>
                      <span aria-hidden className="relative mt-1 block h-5 overflow-hidden rounded-sm bg-ground">
                        {c.marks.map((m) => <span key={m.id} className={cn("absolute inset-y-0 rounded-[2px]", statusLook[m.status].mark)} style={{ insetInlineStart: `${((m.start - 480) / 600) * 100}%`, width: `calc(${(m.duration / 600) * 100}% - 1px)` }} />)}
                      </span>
                    </Link>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MonthView({ w, day, href, f, filter }: ViewProps) {
  const t = useTranslations("app.cal");
  const appt = useTranslations("appt.cal");
  const days = monthDays(w, day, filter);
  const today = todayOf(w);
  return (
    <div>
      <div aria-hidden className="grid grid-cols-7 gap-1 pb-1 text-center text-sm text-muted sm:gap-2">
        {days.slice(0, 7).map((d) => <span key={d.day} className="truncate">{f.dowShort(d.day)}</span>)}
      </div>
      <ol className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((d) => {
          const parts = [["completed", d.completed], ["confirmed", d.confirmed], ["pending", d.pending], ["no_show", d.noShow], ["cancelled", d.cancelled]] as const;
          return (
            <li key={d.day}>
              <Link
                scroll={false}
                href={href({ view: "day", date: d.day })}
                aria-label={`${t("dayLabel", { day: f.long(d.day), n: d.shown, p: d.pending })}${d.holiday ? `, ${appt("holiday")}` : ""}`}
                aria-current={d.day === today ? "date" : undefined}
                className={cn("flex min-h-16 flex-col rounded-xl p-1.5 transition-colors hover:bg-sky/60 active:bg-sky sm:min-h-22 sm:p-2.5", d.day === today ? "bg-sky" : "bg-ground", d.holiday && "hatch-soft", d.day.slice(0, 7) !== day.slice(0, 7) && "opacity-55")}
              >
                <span className="text-sm text-muted tabular-nums">{Number(d.day.slice(8))}</span>
                {d.holiday && <span aria-hidden className="mt-auto hidden text-sm leading-tight sm:block">{appt("holiday")}</span>}
                {d.shown > 0 && (
                  <>
                    <span className="mt-auto text-lg leading-none font-semibold tabular-nums sm:text-2xl">{d.shown}</span>
                    <span aria-hidden className="mt-1.5 flex h-1.5 gap-px overflow-hidden rounded-full">
                      {parts.map(([s, n]) => n > 0 && (s !== "cancelled" || filter.status) && <span key={s} className={statusLook[s].mark} style={{ flex: n }} />)}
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
