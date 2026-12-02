import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { nextWeekday, seedDemoClinic } from "../helpers/fixtures";
import { withTenant } from "@/lib/db/tenant";
import { appointmentEvents, appointments, notificationJobs, patients } from "@/lib/db/schema";
import { pgErrorCode } from "@/lib/errors";
import { zonedToUtc } from "@/lib/time";
import { computeAvailableSlots } from "@/modules/availability/service";
import { createException } from "@/modules/branches/service";
import {
  bookByStaff, bookPublic, cancelByPatient, getManagedAppointment, rescheduleByPatient,
} from "@/modules/appointments/service";
import { processDueNotifications } from "@/modules/notifications/worker";

const db = useTestDatabase();
const TZ = "Europe/Berlin";
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let C: Seed;
let date: string;

const patient = (n: string) => ({ fullName: `Patient ${n}`, email: `p${n}@example.test`, preferredLocale: "de" as const, consentMarketing: false });
const at = (hm: string) => zonedToUtc(date, hm, TZ);

beforeAll(async () => {
  C = await seedDemoClinic({ bufferMinutes: 10 });
  date = nextWeekday(3); // a Wednesday, ≥2 days ahead (beyond lead time)
});

async function slotsFor(doctorId?: string) {
  return withTenant({ clinicId: C.clinicId }, (tx) => computeAvailableSlots(tx, {
    clinicId: C.clinicId, branchId: C.branch.id, serviceId: C.service.id, doctorId, date, enforceBookingWindow: true,
  }));
}

describe("availability", () => {
  it("respects branch hours, lunch break and duration+buffer", async () => {
    const s = await slotsFor(C.doctor.id);
    const local = s.map((x) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(x.start));
    expect(local[0]).toBe("09:00");
    expect(local).not.toContain("12:00"); // break 12–13
    expect(local).not.toContain("11:30"); // 11:30+30+10 overlaps break
    expect(local).toContain("13:00");
    expect(local).not.toContain("16:30"); // 16:30+40 > 17:00
  });

  it("weekend (Sunday) has no slots", async () => {
    const sunday = nextWeekday(0);
    const s = await withTenant({ clinicId: C.clinicId }, (tx) => computeAvailableSlots(tx, {
      clinicId: C.clinicId, branchId: C.branch.id, serviceId: C.service.id, date: sunday, enforceBookingWindow: true,
    }));
    expect(s).toEqual([]);
  });
});

describe("atomic booking", () => {
  it("books a public appointment and blocks the slot + buffer", async () => {
    const r = await bookPublic(C.clinicId, {
      branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("09:00").toISOString(),
      patient: patient("1"), consentPrivacy: true,
    });
    expect(r.manageToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const after = (await slotsFor(C.doctor.id)).map((s) => s.start.getTime());
    expect(after).not.toContain(at("09:00").getTime());
    expect(after).not.toContain(at("09:30").getTime()); // 09:00–09:40 blocked (buffer 10)
    expect(after).toContain(at("10:00").getTime());
    const [appt] = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(appointments).where(eq(appointments.id, r.appointmentId)));
    expect(appt!.blockedUntil.getTime() - appt!.endsAt.getTime()).toBe(10 * 60_000);
    const ev = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(appointmentEvents).where(eq(appointmentEvents.appointmentId, r.appointmentId)));
    expect(ev.map((e) => e.type)).toEqual(["created"]);
  });

  it("requires explicit privacy consent", async () => {
    await expect(bookPublic(C.clinicId, {
      branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("10:00").toISOString(),
      patient: patient("nc"), consentPrivacy: false,
    })).rejects.toThrow();
  });

  it("rejects a second booking of the same doctor & time", async () => {
    await expect(bookPublic(C.clinicId, {
      branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("09:00").toISOString(),
      patient: patient("2"), consentPrivacy: true,
    })).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });
  });

  it("rejects times that are not on the slot grid or outside hours", async () => {
    for (const hm of ["09:07", "12:15", "18:00"]) {
      await expect(bookPublic(C.clinicId, {
        branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at(hm).toISOString(),
        patient: patient(`g${hm.replace(":", "")}`), consentPrivacy: true,
      })).rejects.toMatchObject({ code: "SLOT_UNAVAILABLE" });
    }
  });

  it("concurrent requests for the same slot: exactly one wins", async () => {
    const attempt = (n: number) => bookPublic(C.clinicId, {
      branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("14:00").toISOString(),
      patient: patient(`c${n}`), consentPrivacy: true,
    });
    const results = await Promise.allSettled([attempt(1), attempt(2), attempt(3), attempt(4)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results.filter((x) => x.status === "rejected")) {
      expect((r as PromiseRejectedResult).reason).toMatchObject({ code: "SLOT_UNAVAILABLE" });
    }
  });

  it("'any doctor' assigns the next free doctor for an already taken time", async () => {
    const r = await bookPublic(C.clinicId, {
      branchId: C.branch.id, serviceId: C.service.id, doctorId: null, startsAt: at("09:00").toISOString(),
      patient: patient("any"), consentPrivacy: true,
    });
    const [appt] = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(appointments).where(eq(appointments.id, r.appointmentId)));
    expect(appt!.doctorId).toBe(C.doctor2.id);
  });

  it("database EXCLUDE constraint is the last line of defence (bypassing the service)", async () => {
    const err = await withTenant({ clinicId: C.clinicId }, async (tx) => {
      const [p] = await tx.select().from(patients).limit(1);
      return tx.insert(appointments).values({
        clinicId: C.clinicId, branchId: C.branch.id, doctorId: C.doctor.id, serviceId: C.service.id, patientId: p!.id,
        startsAt: at("09:15"), endsAt: at("09:45"), blockedUntil: at("09:45"),
      });
    }).then(() => null, (e) => e);
    expect(pgErrorCode(err)).toBe("23P01");
  });

  it("vacation exceptions remove availability", async () => {
    await createException(C.ctx, { branchId: null, doctorId: C.doctor2.id, startsAt: at("00:00"), endsAt: at("23:59"), kind: "closed", reason: "Vacation" });
    expect(await slotsFor(C.doctor2.id)).toEqual([]);
    expect((await slotsFor(C.doctor.id)).length).toBeGreaterThan(0);
  });

  it("staff can book for an existing patient (no lead-time restriction)", async () => {
    const appt = await bookByStaff(C.ctx, {
      branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("15:00").toISOString(),
      patient: patient("staff"),
    });
    expect(appt.source).toBe("staff");
  });
});

describe("patient self-service link + notifications", () => {
  it("reschedule then cancel via token, with correct notifications", async () => {
    const r = await bookPublic(C.clinicId, {
      branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: at("10:00").toISOString(),
      patient: patient("self"), consentPrivacy: true,
    });
    const view = await getManagedAppointment(r.manageToken);
    expect(view.status).toBe("confirmed");

    const jobsBefore = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.appointmentId, r.appointmentId)));
    expect(jobsBefore.map((j) => j.kind).sort()).toEqual(["appointment_confirmation", "appointment_reminder"]);
    const reminder = jobsBefore.find((j) => j.kind === "appointment_reminder")!;
    expect(at("10:00").getTime() - reminder.runAt.getTime()).toBe(24 * 3600_000);

    await rescheduleByPatient(r.manageToken, at("10:30"));
    const jobs = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.appointmentId, r.appointmentId)));
    expect(jobs.find((j) => j.id === reminder.id)!.status).toBe("skipped");
    expect(jobs.filter((j) => j.kind === "appointment_reminder" && j.status === "pending")).toHaveLength(1);
    expect(jobs.some((j) => j.kind === "appointment_rescheduled")).toBe(true);

    // Worker delivers due mail (confirmation for the OLD time is superseded → skipped, rescheduled → sent)
    db.sent.length = 0;
    const res = await processDueNotifications();
    expect(res.sent).toBeGreaterThanOrEqual(1);
    const mine = db.sent.filter((m) => m.to === "pself@example.test");
    expect(mine.map((m) => m.subject).join("|")).toMatch(/verschoben/);
    expect(mine.every((m) => /\/manage\/[A-Za-z0-9_-]{43}/.test(m.text))).toBe(true);

    await cancelByPatient(r.manageToken);
    const after = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(appointments).where(and(eq(appointments.id, r.appointmentId))));
    expect(after[0]!.status).toBe("cancelled");
    // the link is revoked after cancellation and the freed slot is bookable again
    await expect(getManagedAppointment(r.manageToken)).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    expect((await slotsFor(C.doctor.id)).map((s) => s.start.getTime())).toContain(at("10:30").getTime());
  });

  it("forged / random tokens are rejected", async () => {
    await expect(getManagedAppointment("A".repeat(43))).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    await expect(getManagedAppointment("../../etc")).rejects.toMatchObject({ code: "INVALID_TOKEN" });
  });

  it("re-enqueueing the same notification is idempotent", async () => {
    const { enqueueNotification } = await import("@/modules/notifications/queue");
    const job = { clinicId: C.clinicId, kind: "appointment_cancelled" as const, recipientEmail: "x@example.test", locale: "de" as const, dedupeKey: `dedupe-test-${Date.now()}` };
    await withTenant({ clinicId: C.clinicId }, (tx) => enqueueNotification(tx, job));
    await withTenant({ clinicId: C.clinicId }, (tx) => enqueueNotification(tx, job));
    const rows = await withTenant({ clinicId: C.clinicId }, (tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.dedupeKey, job.dedupeKey)));
    expect(rows).toHaveLength(1);
  });
});
