import { inScope, leaveOn, live } from "./booking";
import type { Appointment, ApptRow, ApptStatus, Member, Workspace } from "./contract";
import { addDays, clock, monthGrid, weekday, weekOf } from "./time";

export const ranges = ["today", "7d", "30d"] as const;
export type Range = (typeof ranges)[number];
const span = { today: 1, "7d": 7, "30d": 30 };
export type CalFilter = { doctor: string; branch: string; status: "" | ApptStatus };

/** الاسم الأول وأول حرف من العائلة. */
export function shortName(name: string) {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1)?.replace(/^ال(?=.)/, "");
  return last ? `${first} ${last[0]}.` : first;
}

/** الطبيب يرى مواعيده فقط، والباقون يرون مواعيد العيادة. */
export function scope(w: Workspace, m: Member): Workspace {
  if (m.role !== "doctor" && !m.branchIds) return w;
  const doctors = w.doctors.filter((d) => inScope(m, { doctorId: d.id, branchId: d.branchId }));
  const mine = (id: string | null) => id === null || doctors.some((d) => d.id === id);
  return { ...w, doctors, branches: w.branches.filter((b) => !m.branchIds || m.branchIds.includes(b.id)), appointments: w.appointments.filter((a) => inScope(m, a)), events: w.events.filter((e) => mine(e.doctorId)) };
}

const nameIn = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name ?? "";

export const toRow = (w: Workspace, a: Appointment): ApptRow => ({
  id: a.id, ref: a.ref, version: a.version, day: a.day, start: a.start, duration: a.duration, status: a.status, source: a.source,
  doctor: nameIn(w.doctors, a.doctorId), service: nameIn(w.services, a.serviceId), branch: nameIn(w.branches, a.branchId), patient: shortName(w.patients[a.patientId]?.name ?? ""),
});

const stampOf = (a: Appointment) => `${a.day}T${clock(a.start)}`;
const byTime = (a: Appointment, b: Appointment) => stampOf(a).localeCompare(stampOf(b)) || a.id.localeCompare(b.id);
export const todayOf = (w: Workspace) => w.now.slice(0, 10);

export function todayCards(w: Workspace) {
  const today = todayOf(w);
  const all = w.appointments.filter((a) => a.day === today);
  const count = (s: ApptStatus) => all.filter((a) => a.status === s).length;
  return {
    total: all.length - count("cancelled"), completed: count("completed"), confirmed: count("confirmed"), pending: count("pending"), noShow: count("no_show"), cancelled: count("cancelled"),
    pendingLater: w.appointments.filter((a) => a.status === "pending" && a.day > today).length,
    upcoming: all.filter((a) => live(a) && stampOf(a) >= w.now).length,
    website: w.appointments.filter((a) => a.source === "website" && a.createdAt.startsWith(today)).length,
  };
}

export function upcoming(w: Workspace, range: Range) {
  const until = addDays(todayOf(w), span[range] - 1);
  return w.appointments.filter((a) => live(a) && stampOf(a) >= w.now && a.day <= until).sort(byTime);
}

const passes = (f: CalFilter) => (a: Appointment) => (!f.doctor || a.doctorId === f.doctor) && (!f.branch || a.branchId === f.branch) && (!f.status || a.status === f.status);
const calendarDoctors = (w: Workspace, f: CalFilter) => w.doctors.filter((d) => (!f.doctor || d.id === f.doctor) && (!f.branch || d.branchId === f.branch));
const overlaps = (a: Pick<Appointment, "start" | "duration">, b: Pick<Appointment, "start" | "duration">) => a.start < b.start + b.duration && b.start < a.start + a.duration;

/** يضع المتزامن جنباً إلى جنب بدل أن يغطي بعضه بعضاً. */
function lanes(rows: ApptRow[]) {
  const ends: number[] = [];
  const placed = rows.map((r) => {
    let lane = ends.findIndex((e) => e <= r.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = r.start + r.duration;
    return { ...r, lane };
  });
  return placed.map((r) => ({ ...r, of: Math.max(1, ...placed.filter((x) => overlaps(x, r)).map((x) => x.lane + 1)) }));
}

export function column(w: Workspace, day: string, doctorId: string, f: CalFilter) {
  const doctor = w.doctors.find((d) => d.id === doctorId)!;
  const own = w.appointments.filter((a) => a.day === day && a.doctorId === doctorId).filter(passes({ ...f, doctor: "" })).sort(byTime);
  // الملغى لا يغطي موعداً جديداً حُجز مكانه، ويبقى ظاهراً عند اختيار حالة «ملغى».
  const shown = own.filter((a) => a.status !== "cancelled" || !own.some((b) => b.status !== "cancelled" && overlaps(a, b)));
  const leave = leaveOn(w, doctorId, day);
  return { id: `${doctorId}-${day}`, doctorId, day, name: doctor.name, shift: leave ? null : doctor.hours?.[weekday(day)] ?? null, unset: !doctor.hours, leave: leave ? (leave.doctorId ? "leave" as const : "holiday" as const) : null, rows: lanes(shown.map((a) => toRow(w, a))) };
}
export type Column = ReturnType<typeof column>;
export const dayColumns = (w: Workspace, day: string, f: CalFilter) => calendarDoctors(w, f).map((d) => column(w, day, d.id, f));

export const holidayOn = (w: Workspace, day: string) => w.leaves.some((l) => l.doctorId === null && l.from <= day && day <= l.to);

/** shown: عدد المواعيد بلا الملغاة، إلا إن طُلبت الملغاة وحدها. */
const tally = (list: Appointment[], f: CalFilter) => {
  const n = (...s: ApptStatus[]) => list.filter((a) => s.includes(a.status)).length;
  return { shown: f.status === "cancelled" ? list.length : list.length - n("cancelled"), completed: n("completed"), confirmed: n("confirmed"), pending: n("pending"), noShow: n("no_show"), cancelled: n("cancelled") };
};

export function weekMatrix(w: Workspace, day: string, f: CalFilter) {
  const days = weekOf(day);
  const [first = day, last = day] = [days[0], days.at(-1)];
  const list = w.appointments.filter((a) => a.day >= first && a.day <= last).filter(passes(f)).sort(byTime);
  return {
    days: days.map((d) => ({ day: d, holiday: holidayOn(w, d), ...tally(list.filter((a) => a.day === d), f) })),
    rows: calendarDoctors(w, f).map((doc) => ({
      id: doc.id, name: doc.name, unset: !doc.hours,
      cells: days.map((d) => {
        const own = list.filter((a) => a.day === d && a.doctorId === doc.id);
        return { day: d, leave: Boolean(leaveOn(w, doc.id, d)), shift: doc.hours?.[weekday(d)] ?? null, shown: tally(own, f).shown, marks: own.filter((a) => f.status || a.status !== "cancelled").map(({ id, start, duration, status }) => ({ id, start, duration, status })) };
      }),
    })),
  };
}

export function monthDays(w: Workspace, day: string, f: CalFilter) {
  const days = monthGrid(day);
  const [first = day, last = day] = [days[0], days.at(-1)];
  const list = w.appointments.filter((a) => a.day >= first && a.day <= last).filter(passes(f));
  return days.map((d) => ({ day: d, holiday: holidayOn(w, d), ...tally(list.filter((a) => a.day === d), f) }));
}

const backFrom = (w: Workspace, range: Range) => addDays(todayOf(w), 1 - span[range]);

export function activity(w: Workspace, range: Range) {
  const list = w.events.filter((e) => e.at.slice(0, 10) >= backFrom(w, range) && e.at <= w.now).sort((a, b) => b.at.localeCompare(a.at));
  const counts = { booked: 0, moved: 0, cancelled: 0, service: 0, publish: 0 };
  for (const e of list) counts[e.kind]++;
  return { from: backFrom(w, range), counts, latest: list.slice(0, 8).map((e) => ({ id: e.id, kind: e.kind, at: e.at, service: nameIn(w.services, e.serviceId), doctor: nameIn(w.doctors, e.doctorId) })) };
}

export type Alert = { id: string; href: string } & (
  | { kind: "hours" | "service"; name: string }
  | { kind: "reminder"; count: number }
  | { kind: "site"; missing: Workspace["site"]["missing"] }
  | { kind: "domain"; host: string; failed: boolean }
);

/** تُشتق من البيانات نفسها، فتختفي عند إصلاح السبب. */
export function alerts(w: Workspace): Alert[] {
  const { missing, domain } = w.site;
  const out: Alert[] = [
    ...w.doctors.filter((d) => !d.hours).map((d): Alert => ({ id: d.id, kind: "hours", name: d.name, href: "/workspace/hours" })),
    ...w.services.filter((s) => !s.doctorIds.length).map((s): Alert => ({ id: s.id, kind: "service", name: s.name, href: "/workspace/services" })),
  ];
  if (w.failedReminders.length) out.push({ id: "reminder", kind: "reminder", count: w.failedReminders.length, href: "/workspace/notifications" });
  if (missing.length) out.push({ id: "site", kind: "site", missing, href: "/workspace/website" });
  if (domain && domain.status !== "verified") out.push({ id: "domain", kind: "domain", host: domain.host, failed: domain.status === "failed", href: "/workspace/website" });
  return out;
}

/** أرقام مجمعة فقط. لا اسم ولا معرّف مريض يخرج من هنا. */
export function stats(w: Workspace, range: Range) {
  const today = todayOf(w);
  const from = backFrom(w, range);
  // ما انتهى وقته فقط، حتى لا تُحسب مواعيد لم تحدث بعد.
  const list = w.appointments.filter((a) => a.day >= from && `${a.day}T${clock(a.start + a.duration)}` <= w.now);
  const kept = list.filter((a) => a.status !== "cancelled");
  const n = (s: ApptStatus) => list.filter((a) => a.status === s).length;
  const group = (of: (a: Appointment) => string) => {
    const m = new Map<string, number>();
    for (const a of kept) m.set(of(a), (m.get(of(a)) ?? 0) + 1);
    return [...m].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
  };
  return {
    from, to: today, total: list.length, kept: kept.length, completed: n("completed"), noShow: n("no_show"), cancelled: n("cancelled"),
    services: group((a) => a.serviceId).map(({ key, count }) => ({ id: key, name: nameIn(w.services, key), count })),
    sources: group((a) => a.source).map(({ key, count }) => ({ id: key as Appointment["source"], count })),
  };
}

/** أيام الأسبوع الحالي: المصمت انتهى أو يجري اليوم، والمخطط لم يأتِ بعد. */
export const weekBars = (w: Workspace) =>
  weekOf(todayOf(w)).map((day) => ({ day, future: day > todayOf(w), today: day === todayOf(w), count: w.appointments.filter((a) => a.day === day && a.status !== "cancelled").length }));

