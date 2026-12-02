import { must } from "@/lib/utils";
import { refOf } from "./booking";
import type { Appointment, Member, Workspace } from "./contract";
import { addDays, clock, minutesOf, weekday } from "./time";

/** بيانات تجريبية مختلقة وثابتة: نفس البذرة تعطي نفس المواعيد دائماً. */
export const demoNow = "2026-11-30T10:40";
export const demoUser = { name: "Lina Haddad" };
/** أربع عضويات بأدوار وخطط مختلفة، حتى تظهر قواعد الصلاحيات كلها. */
export const memberships: Member[] = [
  { clinicId: "c3", role: "owner", doctorId: null, branchIds: null },
  { clinicId: "c6", role: "receptionist", doctorId: null, branchIds: ["c6-b1"] },
  { clinicId: "c2", role: "admin", doctorId: null, branchIds: null },
  { clinicId: "c8", role: "doctor", doctorId: "c8-d1", branchIds: null },
];

function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const latin = ["Anna Berger", "Murat Yilmaz", "Katrin Vogel", "Sami Nasser", "Julia Krämer", "Tobias Lang", "Hala Darwish", "Peter Schuster", "Nina Albrecht", "Yusuf Demir", "Clara Winter", "Rami Saleh", "Eva Lorenz", "Martin Busch", "Dana Khoury", "Leon Fischer"];
const arabic = ["ليلى حداد", "سامر نجار", "هبة درويش", "كريم الخطيب", "رنا عزيز", "يوسف صباغ", "نور شاهين", "باسل قاسم", "منى الأحمد", "طارق سليم", "دانة خوري", "عمر زيدان", "سلمى ناصر", "فادي منصور"];
type Hours = Workspace["doctors"][number]["hours"];
const week = (from: number, to: number, fri = to): Hours => [[from, to], [from, to], [from, to], [from, to], [from, fri], null, null];

type Spec = { seed: number; names: string[]; branches: string[]; doctors: [name: string, branch: number, hours: Hours][]; services: [name: string, duration: number, doctors: number[], resource?: string, priceCents?: number][]; policy: Workspace["policy"]; leaves: [doctor: number | null, from: string, to: string][]; resources: [kind: string, name: string, branch: number][]; reminders: number; site: Workspace["site"] };
const specs: Record<string, Spec> = {
  c3: {
    seed: 31, names: latin, branches: ["Hamburg Altona", "Hamburg Eppendorf"],
    doctors: [["Dr. Mara Vogt", 0, week(480, 960, 780)], ["Dr. Omar Khalil", 0, week(540, 1020)], ["Dr. Jonas Weber", 1, week(480, 960)], ["Dr. Rana Aziz", 1, week(600, 1080, 900)], ["Dr. Felix Brandt", 1, null]],
    services: [["Hautkrebsvorsorge", 30, [0, 1, 2, 3]], ["Akne-Sprechstunde", 20, [0, 2]], ["Allergietest", 45, [1, 3]], ["Laserbehandlung", 60, [2, 3], "laser", 18900], ["Muttermalkontrolle", 15, [0, 1]], ["Narbentherapie", 60, []]],
    policy: { bufferMin: 5, allowOverlap: false, cancelHours: 24, moveHours: 12, notify: true }, leaves: [[1, "2026-12-07", "2026-12-09"], [null, "2026-12-24", "2026-12-26"], [null, "2027-01-01", "2027-01-01"]], resources: [["laser", "Laser 1", 1]],
    reminders: 3, site: { published: true, missing: ["imprint"], domain: { host: "clinic-1003.example", status: "pending" } },
  },
  c6: {
    seed: 62, names: arabic, branches: ["Berlin Neukölln"],
    doctors: [["د. ربى منصور", 0, week(480, 960)], ["د. سامر الحلبي", 0, week(600, 1080, 840)], ["د. هالة نصر", 0, null]],
    services: [["كشف عام", 30, [0, 1]], ["متابعة ضغط وسكري", 30, [0]], ["تخطيط قلب", 45, [1], "ecg"], ["تطعيم", 15, [0, 1]]],
    policy: { bufferMin: 10, allowOverlap: false, cancelHours: 2, moveHours: 2, notify: true }, leaves: [[1, "2026-12-03", "2026-12-04"], [null, "2026-12-25", "2026-12-26"]], resources: [["ecg", "جهاز تخطيط القلب", 0]],
    reminders: 1, site: { published: true, missing: ["about"], domain: { host: "clinic-1006.example", status: "verified" } },
  },
  c2: {
    seed: 23, names: arabic, branches: ["Köln"],
    doctors: [["د. ياسمين عودة", 0, week(540, 1020, 840)], ["د. بشار عيسى", 0, week(480, 900)]],
    services: [["استشارة أولى", 30, [0, 1]], ["متابعة", 30, [0, 1]], ["فحص دم", 30, [1]], ["تغذية علاجية", 60, []]],
    policy: { bufferMin: 0, allowOverlap: true, cancelHours: 0, moveHours: 0, notify: false }, leaves: [[null, "2026-12-25", "2026-12-26"]], resources: [],
    reminders: 0, site: { published: false, missing: ["logo", "about", "phone"], domain: null },
  },
  c8: {
    seed: 84, names: latin, branches: ["Bonn Zentrum"],
    doctors: [["Dr. Lina Haddad", 0, week(480, 960, 780)], ["Dr. Paul Richter", 0, week(540, 1020)]],
    services: [["U-Untersuchung", 30, [0, 1]], ["Impfung", 30, [0, 1]], ["Akutsprechstunde", 30, [0, 1]], ["Lungenfunktion", 60, [1]]],
    policy: { bufferMin: 5, allowOverlap: false, cancelHours: 24, moveHours: 24, notify: true }, leaves: [[0, "2026-12-10", "2026-12-11"], [null, "2026-12-25", "2026-12-26"]], resources: [],
    reminders: 0, site: { published: true, missing: [], domain: { host: "clinic-1008.example", status: "verified" } },
  },
};

export function createDemoWorkspace(clinicId: string): Workspace {
  const spec = must(specs[clinicId], `demo clinic ${clinicId}`);
  const rnd = random(spec.seed);
  const today = demoNow.slice(0, 10);
  const now = minutesOf(demoNow.slice(11));
  const doctors = spec.doctors.map(([name, branch, hours], i) => ({ id: `${clinicId}-d${i + 1}`, name, branchId: `${clinicId}-b${branch + 1}`, hours }));
  const services = spec.services.map(([name, duration, ds, resource = null], i) => ({ id: `${clinicId}-s${i + 1}`, name, duration, doctorIds: ds.map((d) => must(doctors[d]).id), resource }));
  const leaves = spec.leaves.map(([d, from, to], i) => ({ id: `${clinicId}-v${i + 1}`, doctorId: d === null ? null : must(doctors[d]).id, from, to }));
  const log: Workspace["log"] = [];
  const patients = Object.fromEntries(spec.names.map((name, i) => [`${clinicId}-p${i + 1}`, { name, phone: `000 ${1000 + i}` }]));
  const patientIds = Object.keys(patients);
  const appointments: Appointment[] = [];

  for (let n = -60; n <= 35; n++) {
    const day = addDays(today, n);
    for (const doctor of doctors) {
      const shift = doctor.hours?.[weekday(day)];
      if (!shift || leaves.some((l) => (l.doctorId === null || l.doctorId === doctor.id) && l.from <= day && day <= l.to)) continue;
      const offered = services.filter((s) => s.doctorIds.includes(doctor.id));
      let at = shift[0];
      while (at < shift[1]) {
        const service = must(offered[Math.floor(rnd() * offered.length)], "service");
        const end = at + service.duration;
        const free = rnd() > (n > 14 ? 0.18 : n > 3 ? 0.4 : 0.62);
        // استراحة الظهر 12:00 إلى 13:00
        const busyResource = service.resource !== null && appointments.some((a) => a.day === day && a.branchId === doctor.branchId && services.find((s) => s.id === a.serviceId)!.resource === service.resource && a.start < end + spec.policy.bufferMin && at < a.start + a.duration + spec.policy.bufferMin);
        if (free || busyResource || end > shift[1] || (at < 780 && end > 720)) {
          at += 30;
          continue;
        }
        const past = n < 0 || (n === 0 && end <= now);
        const started = n === 0 && at < now;
        const roll = rnd();
        const status = past
          ? roll < 0.82 ? "completed" : roll < 0.89 ? "no_show" : "cancelled"
          : started || roll < 0.66 ? "confirmed" : roll < 0.91 ? "pending" : "cancelled";
        const from = rnd();
        const created = Math.min(past ? n : 0, n) - (past ? 1 : 0) - Math.floor(rnd() * 40);
        const num = appointments.length + 1;
        const price = must(spec.services[services.indexOf(service)])[4];
        const createdAt = `${addDays(today, created)}T${clock(created === 0 ? 420 + Math.floor(rnd() * (Math.min(n === 0 ? at : now, now) - 420)) : 480 + Math.floor(rnd() * 540))}`;
        appointments.push({
          id: `${clinicId}-a${num}`, ref: refOf(num), version: 1, note: "", holdUntil: status === "pending" && from < 0.46 ? `${addDays(day, -1) > today ? addDays(day, -1) : day}T${clock(at)}` : null,
          cancel: status === "cancelled" ? { reason: roll > 0.95 ? "clinic" : "patient", note: "" } : null, payment: price && from < 0.46 ? { status: status === "cancelled" ? "refund_due" : "paid", amountCents: price, currency: "EUR" } : null, day, start: at, duration: service.duration, doctorId: doctor.id, serviceId: service.id, branchId: doctor.branchId,
          patientId: must(patientIds[Math.floor(rnd() * patientIds.length)]), status, source: from < 0.46 ? "website" : from < 0.8 ? "phone" : "desk",
          createdAt,
        });
        log.push({ id: `${clinicId}-l${log.length + 1}`, apptId: `${clinicId}-a${num}`, at: createdAt, actor: from < 0.46 ? "patient" : "Mara Vogt", kind: "created", from: null, to: "pending", note: "" });
        if (status !== "pending") log.push({ id: `${clinicId}-l${log.length + 1}`, apptId: `${clinicId}-a${num}`, at: past && status !== "cancelled" ? `${day}T${clock(end)}` : createdAt, actor: "Mara Vogt", kind: "status", from: "pending", to: status, note: "" });
        at = Math.ceil((end + spec.policy.bufferMin) / 15) * 15;
      }
    }
  }

  const events: Workspace["events"] = appointments.map((a) => ({ id: `${a.id}-e`, kind: "booked", at: a.createdAt, serviceId: a.serviceId, doctorId: a.doctorId }));
  const add = (kind: Workspace["events"][number]["kind"], n: number, at: string, s: number | null, d: number | null) =>
    events.push({ id: `${clinicId}-x${events.length}`, kind, at: `${addDays(today, n)}T${at}`, serviceId: s === null ? null : must(services[s]).id, doctorId: d === null ? null : must(doctors[d]).id });
  add("moved", 0, "10:31", 0, 0);
  add("cancelled", 0, "10:22", 1, 0);
  add("service", 0, "10:16", services.length - 1, null);
  if (spec.site.published) add("publish", 0, "10:12", null, null);
  add("moved", -3, "15:20", 0, 1);
  add("cancelled", -4, "11:05", 1, 1);
  if (spec.site.published) add("publish", -12, "16:10", null, null);

  return {
    clinicId, now: demoNow, timeZone: "Europe/Berlin", policy: { ...spec.policy }, leaves, log, messages: [], requests: {}, exports: [],
    resources: spec.resources.map(([kind, name, b], i) => ({ id: `${clinicId}-r${i + 1}`, kind, name, branchId: `${clinicId}-b${b + 1}` })), branches: spec.branches.map((name, i) => ({ id: `${clinicId}-b${i + 1}`, name })), doctors, services, patients, appointments, events,
    failedReminders: Array.from({ length: spec.reminders }, (_, i) => ({ id: `${clinicId}-r${i + 1}`, at: `${today}T0${7 + i}:30` })), site: structuredClone(spec.site),
  };
}
