import type { Appointment, ApptStatus, CancelReason, Member, Workspace } from "./contract";
import { can } from "./contract";
import { addDays, clock, minutesOf, weekday } from "./time";
import { toZoned } from "./zone";

/**
 * قواعد الحجز كلها هنا، وتُنفَّذ في الخادم. كل دالة تفحص ثم تكتب بلا انتظار بينهما،
 * فلا يدخل طلبان معاً. قاعدة البيانات الحقيقية تنفذ الشيء نفسه داخل transaction مع قيد تفرّد.
 */
export type Actor = { name: string; member: Member };
export type Result = { ok: true; id: string } | { ok: false; error: string };
export const MAX_AHEAD = 180;
const no = (error: string): Result => ({ ok: false, error });

const at = (day: string, start: number) => `${day}T${clock(start)}`;
export const live = (a: Appointment) => a.status === "pending" || a.status === "confirmed";
/** كل ما يشغل وقتاً. الملغى وحده لا يشغله. */
const occupies = (a: Appointment) => a.status !== "cancelled";
const stampPlus = (stamp: string, minutes: number) => {
  const total = minutesOf(stamp.slice(11)) + minutes;
  return at(addDays(stamp.slice(0, 10), Math.floor(total / 1440)), ((total % 1440) + 1440) % 1440);
};

/** الطبيب يصل إلى مواعيده، والموظف المحصور بفروع يصل إلى فروعه. */
export const inScope = (m: Member, x: { doctorId: string; branchId: string }) => (m.role !== "doctor" || x.doctorId === m.doctorId) && (!m.branchIds || m.branchIds.includes(x.branchId));

export const leaveOn = (w: Workspace, doctorId: string, day: string) => w.leaves.find((l) => (l.doctorId === null || l.doctorId === doctorId) && l.from <= day && day <= l.to);

/** مورد الخدمة في فرع الطبيب، مثل جهاز الليزر. undefined = الخدمة لا تحتاج مورداً، null = تحتاجه وليس في الفرع. */
function resourceFor(w: Workspace, serviceId: string, branchId: string) {
  const kind = w.services.find((s) => s.id === serviceId)?.resource;
  return kind ? w.resources.find((r) => r.kind === kind && r.branchId === branchId)?.id ?? null : undefined;
}

export function conflict(w: Workspace, x: { day: string; start: number; duration: number; doctorId: string; branchId: string; serviceId: string }, exclude?: string): "doctor" | "resource" | null {
  if (w.policy.allowOverlap) return null;
  const end = x.start + x.duration;
  const resource = resourceFor(w, x.serviceId, x.branchId);
  for (const a of w.appointments) {
    if (a.day !== x.day || a.id === exclude || !occupies(a)) continue;
    const buffer = w.policy.bufferMin;
    const near = a.start - buffer < end && x.start < a.start + a.duration + buffer;
    if (near && a.doctorId === x.doctorId) return "doctor";
    if (near && resource && resourceFor(w, a.serviceId, a.branchId) === resource) return "resource";
  }
  return null;
}

export type Availability = { slots: string[]; reason: null | "invalid" | "leave" | "holiday" | "off" | "full" | "past" };

/** أوقات البداية المتاحة: داخل الدوام، خارج الإجازات، بلا تعارض، وليست في الماضي ولا في ساعة لا وجود لها. */
export function availability(w: Workspace, q: { doctorId: string; serviceId: string; day: string; exclude?: string }): Availability {
  const service = w.services.find((s) => s.id === q.serviceId);
  const doctor = w.doctors.find((d) => d.id === q.doctorId);
  const today = w.now.slice(0, 10);
  const none = (reason: Availability["reason"]): Availability => ({ slots: [], reason });
  if (!service || !doctor || !service.doctorIds.includes(doctor.id) || q.day > addDays(today, MAX_AHEAD) || resourceFor(w, service.id, doctor.branchId) === null) return none("invalid");
  if (q.day < today) return none("past");
  const leave = leaveOn(w, doctor.id, q.day);
  if (leave) return none(leave.doctorId ? "leave" : "holiday");
  const shift = doctor.hours?.[weekday(q.day)];
  if (!shift) return none("off");
  const slots: string[] = [];
  for (let start = shift[0]; start + service.duration <= shift[1]; start += 15) {
    const x = { day: q.day, start, duration: service.duration, doctorId: doctor.id, branchId: doctor.branchId, serviceId: service.id };
    if (at(q.day, start) > w.now && toZoned(q.day, start, w.timeZone).kind !== "gap" && !conflict(w, x, q.exclude)) slots.push(clock(start));
  }
  return { slots, reason: slots.length ? null : "full" };
}

function write(w: Workspace, a: Appointment, actor: string, kind: Workspace["log"][number]["kind"], extra: { from?: string; to?: string; note?: string } = {}) {
  w.log.push({ id: `${w.clinicId}-l${w.log.length + 1}`, apptId: a.id, at: w.now, actor, kind, from: extra.from ?? null, to: extra.to ?? null, note: extra.note ?? "" });
}
const event = (w: Workspace, a: Appointment, kind: "booked" | "moved" | "cancelled") => w.events.push({ id: `${a.id}-v${a.version}-${kind}`, kind, at: w.now, serviceId: a.serviceId, doctorId: a.doctorId });

export const MESSAGE_LIMIT = 3;
const sentToday = (w: Workspace, id: string) => w.messages.filter((m) => m.apptId === id && m.at.slice(0, 10) === w.now.slice(0, 10)).length;
function queue(w: Workspace, a: Appointment, kind: Workspace["messages"][number]["kind"], actor: string) {
  w.messages.push({ id: `${w.clinicId}-m${w.messages.length + 1}`, apptId: a.id, at: w.now, kind });
  write(w, a, actor, "message", { to: kind });
}
const notify = (w: Workspace, a: Appointment, kind: Workspace["messages"][number]["kind"]) => {
  if (w.policy.notify) queue(w, a, kind, "system");
};

export type NewAppt = { requestId: string; patientId: string; patient: string; phone: string; branchId: string; serviceId: string; doctorId: string; day: string; time: string; source: Appointment["source"]; note: string; hold: number };

export function book(w: Workspace, x: NewAppt, actor: Actor): Result {
  if (!can.book(actor.member.role)) return no("permission");
  // ضغطتان على زر الحفظ تعطيان موعداً واحداً.
  const earlier = w.requests[x.requestId];
  if (earlier) return { ok: true, id: earlier };
  const service = w.services.find((s) => s.id === x.serviceId);
  const doctor = w.doctors.find((d) => d.id === x.doctorId);
  if (!service || !doctor || !service.doctorIds.includes(doctor.id)) return no("doctorId");
  if (doctor.branchId !== x.branchId || !inScope(actor.member, { doctorId: doctor.id, branchId: doctor.branchId })) return no("branchId");
  const free = availability(w, x);
  if (!free.slots.includes(x.time)) return no("taken");

  let patientId = x.patientId;
  if (patientId) {
    if (!w.patients[patientId]) return no("patientId");
  } else {
    const digits = (p: string) => p.replace(/\D/g, "");
    patientId = Object.entries(w.patients).find(([, p]) => p.name === x.patient && digits(p.phone) === digits(x.phone))?.[0] ?? `${w.clinicId}-p${Object.keys(w.patients).length + 1}`;
    w.patients[patientId] ??= { name: x.patient, phone: x.phone };
  }
  const n = w.appointments.length + 1;
  const a: Appointment = {
    id: `${w.clinicId}-a${n}`, ref: refOf(n), version: 1, day: x.day, start: minutesOf(x.time), duration: service.duration, doctorId: doctor.id, serviceId: service.id, branchId: doctor.branchId, patientId,
    status: x.hold ? "pending" : "confirmed", source: x.source, createdAt: w.now, note: x.note, holdUntil: x.hold ? stampPlus(w.now, x.hold) : null, cancel: null, payment: null,
  };
  w.appointments.push(a);
  w.requests[x.requestId] = a.id;
  write(w, a, actor.name, "created", { to: a.status });
  event(w, a, "booked");
  if (a.status === "confirmed") notify(w, a, "confirmation");
  return { ok: true, id: a.id };
}
export const refOf = (n: number) => `AP-${String(n).padStart(5, "0")}`;

/** حجز مؤقت انتهت صلاحيته يُلغى ويعود وقته متاحاً. */
export function expireHolds(w: Workspace) {
  for (const a of w.appointments) {
    if (a.status !== "pending" || !a.holdUntil || a.holdUntil > w.now) continue;
    Object.assign(a, { status: "cancelled", version: a.version + 1, cancel: { reason: "expired", note: "" } });
    write(w, a, "system", "expired", { from: "pending", to: "cancelled" });
    event(w, a, "cancelled");
  }
}

const hoursLeft = (w: Workspace, a: Appointment) => {
  const ms = (s: string) => {
    const z = toZoned(s.slice(0, 10), minutesOf(s.slice(11)), w.timeZone);
    return z.kind === "gap" ? Date.parse(`${s}:00Z`) : Date.parse(z.utc);
  };
  return (ms(at(a.day, a.start)) - ms(w.now)) / 3_600_000;
};
const manager = (m: Member) => m.role === "owner" || m.role === "admin";

export type Step = { to: Exclude<ApptStatus, "pending"> | "move"; block: null | "permission" | "early" | "late" };

/** الانتقالات المسموحة من الحالة الحالية، وسبب المنع إن وُجد. الواجهة تعرضها والخادم يفرضها. */
export function steps(w: Workspace, a: Appointment, m: Member): Step[] {
  const started = at(a.day, a.start) <= w.now;
  const out: Step[] = [];
  const add = (to: Step["to"], allowed: boolean, block: Step["block"] = null) => out.push({ to, block: !allowed ? "permission" : block });
  const book = can.book(m.role);
  const late = (hours: number): Step["block"] => (hoursLeft(w, a) < hours && !manager(m) ? "late" : null);
  if (a.status === "pending" && !started) add("confirmed", book);
  if (a.status === "confirmed" || (a.status === "pending" && started)) {
    add("completed", true, started ? null : "early");
    add("no_show", true, started ? null : "early");
  }
  if (a.status === "completed" && manager(m)) add("no_show", true);
  if (a.status === "no_show" && manager(m)) add("completed", true);
  if (live(a) && !started) {
    add("move", book, late(w.policy.moveHours));
    add("cancelled", book, late(w.policy.cancelHours));
  }
  return out;
}

function target(w: Workspace, id: string, version: number, m: Member): Appointment | string {
  const a = w.appointments.find((x) => x.id === id);
  if (!a || !inScope(m, a)) return "missing";
  return a.version === version ? a : "stale";
}

export function setStatus(w: Workspace, id: string, version: number, to: Exclude<Step["to"], "move">, actor: Actor, cancel?: { reason: CancelReason; note: string }): Result {
  const a = target(w, id, version, actor.member);
  if (typeof a === "string") return no(a);
  const step = steps(w, a, actor.member).find((s) => s.to === to);
  if (!step) return no("transition");
  if (step.block) return no(step.block);
  if (to === "cancelled" && (!cancel || (cancel.reason === "other" && cancel.note.length < 3))) return no("reason");
  const from = a.status;
  a.status = to;
  a.version++;
  a.holdUntil = null;
  if (to === "cancelled") {
    a.cancel = cancel!;
    if (a.payment?.status === "paid") a.payment.status = "refund_due";
    event(w, a, "cancelled");
  }
  write(w, a, actor.name, "status", { from, to, note: cancel?.note });
  if (to === "confirmed") notify(w, a, "confirmation");
  if (to === "cancelled") notify(w, a, "cancelled");
  return { ok: true, id };
}

export function reschedule(w: Workspace, id: string, version: number, x: { doctorId: string; day: string; time: string }, actor: Actor): Result {
  const a = target(w, id, version, actor.member);
  if (typeof a === "string") return no(a);
  const step = steps(w, a, actor.member).find((s) => s.to === "move");
  if (!step) return no("transition");
  if (step.block) return no(step.block);
  const doctor = w.doctors.find((d) => d.id === x.doctorId);
  if (!doctor || !inScope(actor.member, { doctorId: doctor.id, branchId: doctor.branchId })) return no("doctorId");
  if (!availability(w, { ...x, serviceId: a.serviceId, exclude: a.id }).slots.includes(x.time)) return no("taken");
  const from = at(a.day, a.start);
  Object.assign(a, { day: x.day, start: minutesOf(x.time), doctorId: doctor.id, branchId: doctor.branchId, version: a.version + 1 });
  write(w, a, actor.name, "moved", { from, to: at(a.day, a.start) });
  event(w, a, "moved");
  notify(w, a, "changed");
  return { ok: true, id };
}

export type NoticeKind = "reminder" | "confirmation";
export const noticeKinds = (a: Appointment): NoticeKind[] => (a.status === "confirmed" ? ["reminder", "confirmation"] : ["reminder"]);
/** سبب منع الإشعار، أو null إن كان مسموحاً. */
export const noticeBlock = (w: Workspace, a: Appointment, m: Member) =>
  !can.book(m.role) ? "permission" : !live(a) || at(a.day, a.start) <= w.now ? "transition" : sentToday(w, a.id) >= MESSAGE_LIMIT ? "limit" : null;

export function resend(w: Workspace, id: string, version: number, actor: Actor, kind: NoticeKind): Result {
  const a = target(w, id, version, actor.member);
  if (typeof a === "string") return no(a);
  const block = noticeBlock(w, a, actor.member);
  if (block) return no(block);
  if (!noticeKinds(a).includes(kind)) return no("transition");
  queue(w, a, kind, actor.name);
  return { ok: true, id };
}
