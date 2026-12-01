/**
 * Backend rules agreed for the merge with the new UI: the eight review points and the recommended decisions of
 * docs/reports/Clinicsy-Integration-Report.pdf (§6 and §8), plus migration 0008_frontend_alignment.sql.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { useTestDatabase } from "../helpers/db";
import { nextWeekday, seedDemoClinic } from "../helpers/fixtures";
import { withPlatform, withTenant } from "@/lib/db/tenant";
import { appointments, availabilityExceptions, branches, clinics, patients } from "@/lib/db/schema";
import { zonedToUtc } from "@/lib/time";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { appointmentScope, canAccessAppointment } from "@/modules/rbac/policy";
import { createExceptionLocal } from "@/modules/branches/service";
import { slugSchema } from "@/modules/clinics/validation";
import { createPatient } from "@/modules/patients/service";
import {
  bookByStaff, bookPublic, cancelByPatient, cancelByStaff, listAppointments, rescheduleByPatient, rescheduleByStaff, setStatusByStaff,
} from "@/modules/appointments/service";

useTestDatabase();
const TZ = "Europe/Berlin";
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let C: Seed;
let date: string;
const at = (hm: string, d = date) => zonedToUtc(d, hm, TZ);
const person = (fullName: string, email: string | null = null) => ({ fullName, email: email ?? "", preferredLocale: "de" as const, consentMarketing: false });

/** A member with another role but linked to a doctor profile (e.g. a doctor moved to a custom role). */
const asMember = (roleKey: string, doctorId: string | null): ClinicContext => ({ ...C.ctx, roleKey, doctorId });

async function book(hm: string, extra: Record<string, unknown> = {}) {
  return bookByStaff(C.ctx, {
    branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at(hm).toISOString(),
    patient: person(`Patient ${hm}`, `p${hm.replace(":", "")}@example.test`), ...extra,
  });
}

/** An appointment that already started (staff can no longer book in the past, so it is written directly). */
async function startedAppointment(minutesAgo = 20) {
  return withTenant({ clinicId: C.clinicId }, async (tx) => {
    const [p] = await tx.insert(patients).values({ clinicId: C.clinicId, fullName: "Walk In", preferredLocale: "de" }).returning();
    const startsAt = new Date(Date.now() - minutesAgo * 60_000);
    const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
    const [a] = await tx.insert(appointments).values({
      clinicId: C.clinicId, branchId: C.branch.id, doctorId: C.doctor2.id, serviceId: C.service.id, patientId: p!.id,
      startsAt, endsAt, blockedUntil: endsAt, status: "confirmed", source: "desk",
    }).returning();
    return a!;
  });
}

beforeAll(async () => {
  C = await seedDemoClinic();
  date = nextWeekday(2, 3); // a Tuesday, 3+ days ahead
});

describe("review point 1: doctor scope does not depend on the role name", () => {
  it("a doctor moved to a custom role still sees only their own calendar; managers see all", async () => {
    await book("09:00");
    await bookByStaff(C.ctx, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor2.id, startsAt: at("09:00").toISOString(), patient: person("Other", "other@example.test") });
    const custom = asMember("front_doctor", C.doctor.id);
    expect(appointmentScope(custom).doctorId).toBe(C.doctor.id);
    const seen = await listAppointments(custom, { from: at("00:00"), to: at("23:59") });
    expect(new Set(seen.map((a) => a.doctorId))).toEqual(new Set([C.doctor.id]));
    expect(canAccessAppointment(custom, { branchId: C.branch.id, doctorId: C.doctor2.id })).toBe(false);
    // an owner who also treats patients keeps the whole clinic
    expect(appointmentScope(asMember("owner", C.doctor.id)).doctorId).toBeNull();
  });
});

describe("review points 2 and 3: status changes", () => {
  it("refuses completing or no-show before the visit started", async () => {
    const a = await book("10:00");
    await expect(setStatusByStaff(C.ctx, a.id, "completed")).rejects.toMatchObject({ message: "too_early" });
    await expect(setStatusByStaff(C.ctx, a.id, "no_show")).rejects.toMatchObject({ message: "too_early" });
  });

  it("a concurrent cancel and outcome: exactly one wins", async () => {
    const a = await startedAppointment();
    const results = await Promise.allSettled([cancelByStaff(C.ctx, a.id, { reason: "clinic" }), setStatusByStaff(C.ctx, a.id, "no_show")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const loser = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(["appointment_not_active", "invalid_status_transition"]).toContain(loser.reason.message);
  });

  it("a stale page (old version) is refused instead of overwriting", async () => {
    const a = await startedAppointment(40);
    expect(a.version).toBe(1);
    await setStatusByStaff(C.ctx, a.id, "completed", { expectedVersion: 1 });
    await expect(setStatusByStaff(C.ctx, a.id, "no_show", { expectedVersion: 1 })).rejects.toMatchObject({ message: "stale_appointment" });
  });

  it("correcting an outcome (completed ⇄ no_show) is for managers only", async () => {
    const a = await startedAppointment(60);
    await setStatusByStaff(C.ctx, a.id, "completed");
    const desk = asMember("receptionist", null);
    await expect(setStatusByStaff(desk, a.id, "no_show")).rejects.toMatchObject({ message: "invalid_status_transition" });
    await setStatusByStaff(C.ctx, a.id, "no_show"); // owner
    const [row] = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(appointments).where(eq(appointments.id, a.id)));
    expect(row).toMatchObject({ status: "no_show", version: 3 });
  });

  it("a doctor records the outcome only: no confirm, move or cancel", async () => {
    const doctor = asMember("doctor", C.doctor2.id);
    const a = await startedAppointment(90);
    const later = await bookByStaff(C.ctx, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor2.id, startsAt: at("11:00").toISOString(), patient: person("Later", "later@example.test") });
    await expect(cancelByStaff(doctor, later.id, { reason: "doctor" })).rejects.toMatchObject({ message: "doctor_outcome_only" });
    await expect(rescheduleByStaff(doctor, later.id, at("11:30"))).rejects.toMatchObject({ message: "doctor_outcome_only" });
    await expect(setStatusByStaff(doctor, later.id, "confirmed")).rejects.toMatchObject({ message: "doctor_outcome_only" });
    await setStatusByStaff(doctor, a.id, "completed");
  });
});

describe("review point 4: a shared family e-mail does not merge people", () => {
  it("same e-mail, different names → two patients; same e-mail and name → the same patient", async () => {
    const family = "family@example.test";
    const r1 = await bookPublic(C.clinicId, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("13:00").toISOString(), patient: person("Mona Haddad", family), consentPrivacy: true });
    const r2 = await bookPublic(C.clinicId, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("13:30").toISOString(), patient: person("Sami Haddad", family), consentPrivacy: true });
    const r3 = await bookPublic(C.clinicId, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("14:00").toISOString(), patient: person("  mona   HADDAD ", family), consentPrivacy: true });
    const ids = await withTenant({ clinicId: C.clinicId }, async (tx) => {
      const rows = await tx.select({ id: appointments.id, patientId: appointments.patientId }).from(appointments).where(eq(appointments.clinicId, C.clinicId));
      const byId = new Map(rows.map((r) => [r.id, r.patientId]));
      return [r1, r2, r3].map((r) => byId.get(r.appointmentId));
    });
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[2]).toBe(ids[0]);
    await expect(createPatient(C.ctx, { fullName: "Mona Haddad", email: family })).rejects.toMatchObject({ message: "patient_email_exists" });
    await expect(createPatient(C.ctx, { fullName: "Lina Haddad", email: family })).resolves.toMatchObject({ fullName: "Lina Haddad" });
  });
});

describe("review point 5 and the notice period: patient self-service", () => {
  it("a suspended clinic takes no moves, but the patient can still cancel", async () => {
    const r = await bookPublic(C.clinicId, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("15:00").toISOString(), patient: person("Self Service", "self@example.test"), consentPrivacy: true });
    await withPlatform((tx) => tx.update(clinics).set({ status: "suspended" }).where(eq(clinics.id, C.clinicId)));
    try {
      await expect(rescheduleByPatient(r.manageToken, at("15:30"))).rejects.toMatchObject({ message: "Clinic is suspended" });
      await cancelByPatient(r.manageToken);
    } finally {
      await withPlatform((tx) => tx.update(clinics).set({ status: "active" }).where(eq(clinics.id, C.clinicId)));
    }
    const [row] = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(appointments).where(eq(appointments.id, r.appointmentId)));
    expect(row).toMatchObject({ status: "cancelled", cancelReason: "patient" });
  });

  it("the clinic's notice period closes cancelling and moving via the link", async () => {
    const r = await bookPublic(C.clinicId, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("16:00").toISOString(), patient: person("Late Mover", "late@example.test"), consentPrivacy: true });
    await withPlatform((tx) => tx.update(clinics).set({ cancelNoticeHours: 168 }).where(eq(clinics.id, C.clinicId)));
    try {
      await expect(cancelByPatient(r.manageToken)).rejects.toMatchObject({ message: "too_late_to_cancel" });
      await expect(rescheduleByPatient(r.manageToken, at("16:30"))).rejects.toMatchObject({ message: "too_late_to_reschedule" });
    } finally {
      await withPlatform((tx) => tx.update(clinics).set({ cancelNoticeHours: 0 }).where(eq(clinics.id, C.clinicId)));
    }
  });
});

describe("review point 6: holidays use the branch time zone", () => {
  it("converts with the branch's zone and closes the whole last day", async () => {
    // The clinic is in Berlin; its branch is moved to New York for this test (the plan allows one branch).
    const setZone = (timezone: string) => withTenant({ clinicId: C.clinicId }, (tx) => tx.update(branches).set({ timezone }).where(eq(branches.id, C.branch.id)));
    await setZone("America/New_York");
    try {
      const ex = await createExceptionLocal(C.ctx, { branchId: C.branch.id, fromDate: "2027-03-01", toDate: "2027-03-02", reason: "Holiday" });
      expect(ex.startsAt.toISOString()).toBe("2027-03-01T05:00:00.000Z"); // 00:00 in New York
      expect(ex.endsAt.toISOString()).toBe("2027-03-03T05:00:00.000Z"); // next midnight, not 23:59
      await withTenant({ clinicId: C.clinicId }, (tx) => tx.delete(availabilityExceptions).where(and(eq(availabilityExceptions.clinicId, C.clinicId), eq(availabilityExceptions.id, ex.id))));
    } finally {
      await setZone("Europe/Berlin");
    }
  });
});

describe("review points 7 and 8", () => {
  it("staff cannot book or move into the past", async () => {
    const yesterday = new Date(Date.now() - 24 * 3600_000);
    await expect(bookByStaff(C.ctx, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: yesterday.toISOString(), patient: person("Past", "past@example.test") }))
      .rejects.toMatchObject({ message: "in_past" });
    const a = await book("16:30");
    await expect(rescheduleByStaff(C.ctx, a.id, yesterday)).rejects.toMatchObject({ message: "in_past" });
  });

  it("platform route names cannot become clinic addresses", () => {
    for (const s of ["owner", "workspace", "account", "manage"]) expect(slugSchema.safeParse(s).success).toBe(false);
    expect(slugSchema.safeParse("praxis-mueller").success).toBe(true);
  });
});

describe("decisions: channel, no e-mail for walk-ins, idempotent create, move to another doctor, cancel reasons", () => {
  it("stores the front-desk channel and books a walk-in without e-mail", async () => {
    const a = await bookByStaff(C.ctx, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor2.id, startsAt: at("09:30").toISOString(), source: "phone", patient: { fullName: "No Mail", preferredLocale: "de" } });
    expect(a.source).toBe("phone");
    const [p] = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(patients).where(eq(patients.id, a.patientId)));
    expect(p!.email).toBeNull();
  });

  it("the same request id twice returns the same appointment", async () => {
    const requestId = randomUUID();
    const input = { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor2.id, startsAt: at("10:30").toISOString(), requestId, patient: person("Twice", "twice@example.test") };
    const [a, b] = [await bookByStaff(C.ctx, input), await bookByStaff(C.ctx, input)];
    expect(b.id).toBe(a.id);
  });

  it("moves an appointment to another doctor and bumps the version", async () => {
    const a = await book("14:30");
    const moved = await rescheduleByStaff(C.ctx, a.id, at("15:00"), { doctorId: C.doctor2.id, expectedVersion: 1 });
    expect(moved).toMatchObject({ doctorId: C.doctor2.id, version: 2 });
    expect(moved.startsAt.toISOString()).toBe(at("15:00").toISOString());
  });

  it("cancel keeps a fixed reason and an optional note; a bare text from old forms becomes the note", async () => {
    const a = await book("16:00", { doctorId: C.doctor2.id });
    await cancelByStaff(C.ctx, a.id, "Patient called, flu");
    const [row] = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(appointments).where(eq(appointments.id, a.id)));
    expect(row).toMatchObject({ status: "cancelled", cancelReason: "other", cancelNote: "Patient called, flu" });
    await expect(cancelByStaff(C.ctx, a.id, { reason: "vacation" })).rejects.toBeTruthy();
  });
});
