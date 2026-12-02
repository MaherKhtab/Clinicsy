import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findAppointments, listQuery, toCsv } from "@/features/clinic-app/appointments/query";
import { availability, book, conflict, expireHolds, MESSAGE_LIMIT, refOf, reschedule, resend, setStatus, steps, type NewAppt } from "@/features/clinic-app/booking";
import { scope } from "@/features/clinic-app/compute";
import { load, openDb, transact } from "@/features/clinic-app/db";
import { workspaceSchema, type Member } from "@/features/clinic-app/contract";
import { createDemoWorkspace, memberships } from "@/features/clinic-app/demo";
import { clock } from "@/features/clinic-app/time";
import { clockChange, toZoned } from "@/features/clinic-app/zone";
import ar from "../../messages/appt/ar.json";
import de from "../../messages/appt/de.json";
import en from "../../messages/appt/en.json";

const make = (id = "c3") => createDemoWorkspace(id);
const actor = (m: Member = memberships[0]!) => ({ name: "Test", member: m });
const reception: Member = { clinicId: "c3", role: "receptionist", doctorId: null, branchIds: ["c3-b1"] };
let n = 0;
const order = (w = make(), change: Partial<NewAppt> = {}): NewAppt => {
  const x = { requestId: `r${++n}`, patientId: "c3-p1", patient: "", phone: "", branchId: "c3-b1", serviceId: "c3-s1", doctorId: "c3-d1", day: "2026-12-01", source: "desk" as const, note: "", hold: 0, ...change };
  return { time: availability(w, x).slots[0]!, ...x };
};
const get = (w: ReturnType<typeof make>, id: string) => w.appointments.find((a) => a.id === id)!;
const booked = (w: ReturnType<typeof make>, change: Partial<NewAppt> = {}) => {
  const r = book(w, order(w, change), actor());
  if (!r.ok) throw new Error(r.error);
  return get(w, r.id);
};

describe("time zone", () => {
  it("follows German summer and winter time", () => {
    expect(toZoned("2026-11-30", 660, "Europe/Berlin")).toEqual({ kind: "ok", utc: "2026-11-30T10:00:00.000Z", offset: 60 });
    expect(toZoned("2026-07-01", 660, "Europe/Berlin")).toEqual({ kind: "ok", utc: "2026-07-01T09:00:00.000Z", offset: 120 });
    expect(toZoned("2027-03-28", 150, "Europe/Berlin")).toEqual({ kind: "gap" });
    expect(toZoned("2026-10-25", 150, "Europe/Berlin")).toEqual({ kind: "ambiguous", utc: "2026-10-25T00:30:00.000Z", offset: 120 });
    expect([clockChange("2027-03-28", "Europe/Berlin"), clockChange("2026-10-25", "Europe/Berlin"), clockChange("2027-03-27", "Europe/Berlin"), clockChange("2027-03-29", "Europe/Berlin")]).toEqual([60, -60, 0, 0]);
  });
  it("never offers an hour that does not exist", () => {
    const w = make();
    w.doctors[0]!.hours = [null, null, null, null, null, null, [0, 300]];
    const { slots } = availability(w, { doctorId: "c3-d1", serviceId: "c3-s1", day: "2027-03-28" });
    expect(slots).toContain("01:30");
    expect(slots.filter((s) => s >= "02:00" && s < "03:00")).toEqual([]);
    expect(slots).toContain("03:00");
  });
});

describe("availability", () => {
  it("keeps duration, buffer and working hours", () => {
    const w = make();
    const a = booked(w);
    const { slots } = availability(w, order(w));
    for (const s of slots) {
      const start = Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
      expect(start >= 480 && start + 30 <= 960).toBe(true);
      expect(start + 30 + w.policy.bufferMin <= a.start || a.start + a.duration + w.policy.bufferMin <= start).toBe(true);
    }
  });
  it("says why a day has no times", () => {
    const w = make();
    const why = (doctorId: string, day: string, serviceId = "c3-s1") => availability(w, { doctorId, serviceId, day }).reason;
    expect(why("c3-d2", "2026-12-08")).toBe("leave");
    expect(why("c3-d1", "2026-12-25")).toBe("holiday");
    expect(why("c3-d1", "2026-12-05")).toBe("off");
    expect(why("c3-d5", "2026-12-01")).toBe("invalid");
    expect(why("c3-d1", "2026-11-29")).toBe("past");
    expect(why("c3-d1", "2028-01-03")).toBe("invalid");
    expect(why("c3-d4", "2026-12-01", "c3-s2")).toBe("invalid");
  });
  it("shares a resource between two doctors, and allows overlap only by policy", () => {
    const w = make();
    const day = "2026-12-15";
    w.appointments = w.appointments.filter((a) => a.day !== day);
    const laser = { branchId: "c3-b2", serviceId: "c3-s4", day, time: "10:00" };
    expect(book(w, order(w, { ...laser, doctorId: "c3-d3" }), actor()).ok).toBe(true);
    expect(book(w, order(w, { ...laser, doctorId: "c3-d4" }), actor())).toEqual({ ok: false, error: "taken" });
    expect(conflict(w, { day, start: 600, duration: 60, doctorId: "c3-d4", branchId: "c3-b2", serviceId: "c3-s4" })).toBe("resource");
    expect(conflict(w, { day, start: 600, duration: 20, doctorId: "c3-d3", branchId: "c3-b2", serviceId: "c3-s2" })).toBe("doctor");
    w.policy.allowOverlap = true;
    expect(book(w, order(w, { ...laser, doctorId: "c3-d4" }), actor()).ok).toBe(true);
  });
});

describe("booking", () => {
  it("two requests for one time: the first wins, and a double click books once", () => {
    const w = make();
    const x = order(w);
    const first = book(w, x, actor());
    expect(book(w, x, actor())).toEqual(first);
    expect(book(w, { ...x, requestId: "other" }, actor())).toEqual({ ok: false, error: "taken" });
    expect(w.appointments.filter((a) => a.day === x.day && a.doctorId === x.doctorId && clock(a.start) === x.time && a.status !== "cancelled")).toHaveLength(1);
    expect(workspaceSchema.safeParse(w).success).toBe(true);
  });
  it("respects branch and role", () => {
    const w = make();
    expect(book(w, order(w, { branchId: "c3-b2", doctorId: "c3-d3" }), actor(reception))).toEqual({ ok: false, error: "branchId" });
    expect(book(w, order(w, { branchId: "c3-b2" }), actor())).toEqual({ ok: false, error: "branchId" });
    expect(book(w, order(w), actor({ ...reception, role: "doctor", doctorId: "c3-d1" }))).toEqual({ ok: false, error: "permission" });
    expect(new Set(scope(w, reception).appointments.map((a) => a.branchId))).toEqual(new Set(["c3-b1"]));
    const foreign = w.appointments.find((a) => a.branchId === "c3-b2" && a.status === "pending")!;
    expect(setStatus(w, foreign.id, 1, "confirmed", actor(reception))).toEqual({ ok: false, error: "missing" });
  });
  it("uses the existing patient, or creates one record only once", () => {
    const w = make();
    const before = Object.keys(w.patients).length;
    booked(w, { patientId: "", patient: "Neue Person", phone: "000 777777" });
    booked(w, { patientId: "", patient: "Neue Person", phone: "000777777" });
    expect(Object.keys(w.patients)).toHaveLength(before + 1);
    expect(book(w, order(w, { patientId: "nobody" }), actor())).toEqual({ ok: false, error: "patientId" });
  });
  it("records a confirmation only when confirmed and allowed", () => {
    const w = make();
    const kinds = (id: string) => w.messages.filter((m) => m.apptId === id).map((m) => m.kind);
    expect(kinds(booked(w).id)).toEqual(["confirmation"]);
    expect(kinds(booked(w, { hold: 30 }).id)).toEqual([]);
    w.policy.notify = false;
    expect(kinds(booked(w).id)).toEqual([]);
  });
  it("a hold lapses, frees its time and is logged", () => {
    const w = make();
    const x = order(w, { hold: 30 });
    const r = book(w, x, actor());
    const a = get(w, r.ok ? r.id : "");
    expect([a.status, a.holdUntil]).toEqual(["pending", "2026-11-30T11:10"]);
    expect(availability(w, x).slots).not.toContain(x.time);
    w.now = "2026-11-30T11:09";
    expireHolds(w);
    expect(a.status).toBe("pending");
    w.now = "2026-11-30T11:10";
    expireHolds(w);
    expect([a.status, a.cancel?.reason, w.log.at(-1)?.kind]).toEqual(["cancelled", "expired", "expired"]);
    expect(availability(w, x).slots).toContain(x.time);
  });
  it("a hold across midnight keeps its date", () => {
    const w = make();
    expect(booked(w, { hold: 1440 }).holdUntil).toBe("2026-12-01T10:40");
  });
});

describe("states", () => {
  it("only allowed transitions, each written to the log", () => {
    const w = make();
    const a = booked(w, { hold: 120 });
    expect(setStatus(w, a.id, 1, "completed", actor())).toEqual({ ok: false, error: "transition" });
    expect(setStatus(w, a.id, 1, "confirmed", actor()).ok).toBe(true);
    expect(w.log.filter((l) => l.apptId === a.id).map((l) => [l.kind, l.from, l.to])).toEqual([["created", null, "pending"], ["status", "pending", "confirmed"], ["message", null, "confirmation"]]);
    expect(setStatus(w, a.id, 2, "completed", actor())).toEqual({ ok: false, error: "early" });
    expect(setStatus(w, a.id, 1, "cancelled", actor(), { reason: "patient", note: "" })).toEqual({ ok: false, error: "stale" });
    expect(setStatus(w, a.id, 2, "cancelled", actor())).toEqual({ ok: false, error: "reason" });
    expect(setStatus(w, a.id, 2, "cancelled", actor(), { reason: "other", note: "" })).toEqual({ ok: false, error: "reason" });
    expect(setStatus(w, a.id, 2, "cancelled", actor(), { reason: "patient", note: "" }).ok).toBe(true);
    expect(steps(w, a, memberships[0]!)).toEqual([]);
    expect(availability(w, order(w)).slots).toContain(clock(a.start));
  });
  it("cancellation policy binds reception, not the manager", () => {
    const w = make();
    const soon = w.appointments.find((a) => a.day === "2026-11-30" && a.status === "confirmed" && a.start > 660 && a.branchId === "c3-b1")!;
    expect(steps(w, soon, reception).filter((s) => s.to === "cancelled" || s.to === "move").map((s) => s.block)).toEqual(["late", "late"]);
    expect(setStatus(w, soon.id, 1, "cancelled", actor(reception), { reason: "patient", note: "" })).toEqual({ ok: false, error: "late" });
    expect(setStatus(w, soon.id, 1, "cancelled", actor(), { reason: "patient", note: "" }).ok).toBe(true);
  });
  it("a paid appointment becomes a refund when cancelled", () => {
    const w = make();
    const paid = w.appointments.find((a) => a.payment?.status === "paid" && a.day > "2026-12-01")!;
    setStatus(w, paid.id, 1, "cancelled", actor(), { reason: "clinic", note: "" });
    expect(paid.payment!.status).toBe("refund_due");
  });
  it("reschedules under the same rules and ignores its own old time", () => {
    const w = make();
    const a = booked(w);
    const was = clock(a.start);
    expect(availability(w, { ...order(w), exclude: a.id }).slots).toContain(was);
    expect(reschedule(w, a.id, 1, { doctorId: "c3-d2", day: "2026-12-08", time: "10:00" }, actor())).toEqual({ ok: false, error: "taken" });
    const time = availability(w, { doctorId: "c3-d1", serviceId: "c3-s1", day: "2026-12-02" }).slots[0]!;
    expect(reschedule(w, a.id, 1, { doctorId: "c3-d1", day: "2026-12-02", time }, actor()).ok).toBe(true);
    expect(w.log.filter((l) => l.kind === "moved" && l.apptId === a.id)).toMatchObject([{ from: `2026-12-01T${was}`, to: `2026-12-02T${time}` }]);
  });
  it("limits reminders", () => {
    const w = make();
    const a = booked(w);
    for (let i = 1; i < MESSAGE_LIMIT; i++) expect(resend(w, a.id, 1, actor(), "reminder").ok).toBe(true);
    expect(resend(w, a.id, 1, actor(), "reminder")).toEqual({ ok: false, error: "limit" });
  });
});

describe("list and export", () => {
  it("searches by name and reference, and combines filters", () => {
    const w = make();
    const q = (x: object) => listQuery.parse({ period: "all", ...x });
    expect(findAppointments(w, q({}), refOf(7).toLowerCase()).rows.map((a) => a.ref)).toEqual([refOf(7)]);
    expect(findAppointments(w, q({}), "ANNA").rows.every((a) => w.patients[a.patientId]!.name.includes("Anna"))).toBe(true);
    expect(findAppointments(make("c6"), q({}), "مني الاحمد").rows.length).toBeGreaterThan(0);
    const r = findAppointments(w, q({ doctor: "c3-d1", status: "pending", from: "2026-12-01", to: "2026-12-04" }), "");
    expect(r.rows.every((a) => a.doctorId === "c3-d1" && a.status === "pending" && a.day >= "2026-12-01" && a.day <= "2026-12-04")).toBe(true);
    expect(Object.values(r.counts).reduce((x, y) => x + y)).toBe(r.all);
    expect(listQuery.parse({ period: "x", status: "y", page: "-3", from: "nope" })).toMatchObject({ period: "today", status: "", page: 1, from: "" });
  });
  it("exports no personal data, caps the rows and defuses formulas", () => {
    const w = make();
    w.services[0]!.name = '=HYPERLINK("x")';
    const csv = toCsv(w, w.appointments);
    expect(csv.trim().split("\r\n")).toHaveLength(501);
    for (const p of Object.values(w.patients)) expect(csv.includes(p.name) || csv.includes(p.phone)).toBe(false);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

it("message texts reveal no medical detail, and all languages match", () => {
  const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [p + k]));
  expect(keys(en).sort()).toEqual(keys(ar).sort());
  expect(keys(de).sort()).toEqual(keys(ar).sort());
  for (const m of [ar, en, de]) for (const body of Object.values(m.msg.body)) expect(new Set(body.match(/\{(\w+)\}/g))).toEqual(new Set(["{clinic}", "{day}", "{time}"]));
});

describe("database", () => {
  it("writes the status and its event together, and reads them back", () => {
    const db = openDb(":memory:");
    const a = transact("c3", (w) => get(w, (book(w, order(w, { hold: 120, patientId: "", patient: "Neue Person", phone: "000 1234567" }), actor()) as { id: string }).id), db);
    transact("c3", (w) => setStatus(w, a.id, 1, "confirmed", actor()), db);
    expect(db.prepare("SELECT status, version FROM appointments WHERE id = ?").get(a.id)).toMatchObject({ status: "confirmed", version: 2 });
    expect(db.prepare("SELECT kind FROM appointment_log WHERE appointment = ? ORDER BY rowid").all(a.id).map((r) => r.kind)).toEqual(["created", "status", "message"]);
    const w = load("c3", db);
    expect(workspaceSchema.safeParse(w).success).toBe(true);
    expect(w.patients[get(w, a.id).patientId]!.name).toBe("Neue Person");
    expect(new Set(w.log.map((l) => l.id)).size).toBe(w.log.length);
    expect(load("c6", db).appointments.some((x) => x.id === a.id)).toBe(false);
  });
  it("a failure rolls everything back, and the log cannot be altered", () => {
    const db = openDb(":memory:");
    const x = order();
    expect(() => transact("c3", (w) => { book(w, x, actor()); throw new Error("crash"); }, db)).toThrow("crash");
    expect(db.prepare("SELECT count(*) n FROM appointments").get()!.n).toBe(0);
    expect(db.prepare("SELECT count(*) n FROM appointment_log").get()!.n).toBe(0);
    transact("c3", (w) => book(w, x, actor()), db);
    expect(() => db.exec("UPDATE appointment_log SET kind = 'x'")).toThrow("append-only");
    expect(() => db.exec("DELETE FROM appointment_log")).toThrow("append-only");
    expect(() => db.exec("UPDATE appointments SET status = 'unknown'")).toThrow("CHECK");
  });
  it("survives a restart", () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "clinic-")), "x.sqlite");
    const first = openDb(file);
    const r = transact("c3", (w) => book(w, order(w), actor()), first);
    first.close();
    const second = openDb(file);
    expect(r.ok && get(load("c3", second), r.id).status).toBe("confirmed");
    second.close();
  });
  it("a double click stays one booking across two transactions", () => {
    const db = openDb(":memory:");
    const x = order();
    expect(transact("c3", (w) => book(w, x, actor()), db)).toEqual(transact("c3", (w) => book(w, x, actor()), db));
    expect(db.prepare("SELECT count(*) n FROM appointments").get()!.n).toBe(1);
  });
  it("offers a confirmation only for a confirmed appointment", () => {
    const w = make();
    expect(resend(w, booked(w, { hold: 30 }).id, 1, actor(), "confirmation")).toEqual({ ok: false, error: "transition" });
    expect(resend(w, booked(w).id, 1, actor(), "confirmation").ok).toBe(true);
  });
});
