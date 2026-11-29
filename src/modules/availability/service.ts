import { and, eq, gt, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import type { Tx } from "@/lib/db/tenant";
import {
  appointments, availabilityExceptions, branches, clinics, doctors, doctorServices, services, workingHours,
} from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { addDaysISO, localDate } from "@/lib/time";
import { computeSlots, dayWindow, type SlotQuery, type WeeklyRule } from "./engine";

export interface SlotRequest {
  clinicId: string;
  branchId: string;
  serviceId: string;
  doctorId?: string | null;
  date: string;
  /** staff bookings ignore lead time / horizon */
  enforceBookingWindow: boolean;
  /** when rescheduling, the appointment being moved does not block itself */
  excludeAppointmentId?: string;
  now?: Date;
}

export interface Slot { start: Date; doctorId: string }

const toRule = (r: typeof workingHours.$inferSelect): WeeklyRule => ({
  weekday: r.weekday, startTime: r.startTime, endTime: r.endTime, kind: r.kind,
});

export async function loadBookingContext(tx: Tx, clinicId: string, branchId: string, serviceId: string) {
  const [clinic] = await tx.select().from(clinics).where(eq(clinics.id, clinicId));
  const [branch] = await tx.select().from(branches).where(and(eq(branches.clinicId, clinicId), eq(branches.id, branchId), eq(branches.isActive, true)));
  const [service] = await tx.select().from(services).where(and(eq(services.clinicId, clinicId), eq(services.id, serviceId), eq(services.isActive, true)));
  if (!clinic || !branch || !service) throw new AppError("NOT_FOUND", "booking_target_not_found");
  return { clinic, branch, service };
}

/** Doctors that offer the service and work at the branch (or have no personal schedule at all). */
export async function eligibleDoctorIds(tx: Tx, clinicId: string, branchId: string, serviceId: string): Promise<string[]> {
  const rows = await tx
    .select({
      id: doctors.id,
      hereRules: sql<number>`(SELECT count(*) FROM working_hours w WHERE w.clinic_id = ${clinicId} AND w.doctor_id = ${doctors.id} AND w.branch_id = ${branchId})`,
      anyRules: sql<number>`(SELECT count(*) FROM working_hours w WHERE w.clinic_id = ${clinicId} AND w.doctor_id = ${doctors.id})`,
    })
    .from(doctors)
    .innerJoin(doctorServices, and(eq(doctorServices.doctorId, doctors.id), eq(doctorServices.clinicId, doctors.clinicId)))
    .where(and(eq(doctors.clinicId, clinicId), eq(doctors.isActive, true), eq(doctorServices.serviceId, serviceId)));
  return rows.filter((r) => Number(r.hereRules) > 0 || Number(r.anyRules) === 0).map((r) => r.id);
}

export async function computeAvailableSlots(tx: Tx, req: SlotRequest): Promise<Slot[]> {
  const now = req.now ?? new Date();
  const { clinic, branch, service } = await loadBookingContext(tx, req.clinicId, req.branchId, req.serviceId);
  const tz = branch.timezone;

  if (req.enforceBookingWindow) {
    const today = localDate(now, tz);
    if (req.date < today || req.date > addDaysISO(today, clinic.bookingHorizonDays)) return [];
  }

  const allEligible = await eligibleDoctorIds(tx, req.clinicId, req.branchId, req.serviceId);
  const doctorIds = req.doctorId ? allEligible.filter((d) => d === req.doctorId) : allEligible;
  if (doctorIds.length === 0) return [];

  const window = dayWindow(req.date, tz);
  const winStart = new Date(window.start), winEnd = new Date(window.end);

  const hours = await tx.select().from(workingHours).where(and(eq(workingHours.clinicId, req.clinicId), eq(workingHours.branchId, req.branchId)));
  const branchHours = hours.filter((h) => h.doctorId === null).map(toRule);

  const exceptions = await tx.select().from(availabilityExceptions).where(and(
    eq(availabilityExceptions.clinicId, req.clinicId),
    lt(availabilityExceptions.startsAt, winEnd),
    gt(availabilityExceptions.endsAt, winStart),
    or(isNull(availabilityExceptions.branchId), eq(availabilityExceptions.branchId, req.branchId)),
  ));

  const busyRows = await tx.select({ doctorId: appointments.doctorId, startsAt: appointments.startsAt, blockedUntil: appointments.blockedUntil })
    .from(appointments).where(and(
      eq(appointments.clinicId, req.clinicId),
      inArray(appointments.doctorId, doctorIds),
      inArray(appointments.status, ["pending", "confirmed"]),
      lt(appointments.startsAt, winEnd),
      gt(appointments.blockedUntil, winStart),
      req.excludeAppointmentId ? ne(appointments.id, req.excludeAppointmentId) : undefined,
    ));

  const result: Slot[] = [];
  for (const doctorId of doctorIds) {
    const q: SlotQuery = {
      date: req.date,
      timezone: tz,
      branchHours,
      doctorHours: hours.filter((h) => h.doctorId === doctorId).map(toRule),
      exceptions: exceptions
        .filter((e) => e.doctorId === null || e.doctorId === doctorId)
        .map((e) => ({ startsAt: e.startsAt, endsAt: e.endsAt, kind: e.kind, doctorScoped: e.doctorId !== null })),
      busy: busyRows.filter((b) => b.doctorId === doctorId).map((b) => ({ start: b.startsAt.getTime(), end: b.blockedUntil.getTime() })),
      durationMinutes: service.durationMinutes,
      bufferMinutes: service.bufferMinutes,
      stepMinutes: clinic.slotIntervalMinutes,
      now,
      // Staff may record walk-ins / back-dated visits; the public must respect the lead time.
      leadMinutes: req.enforceBookingWindow ? clinic.bookingLeadMinutes : -1e9,
    };
    for (const start of computeSlots(q)) result.push({ start, doctorId });
  }
  result.sort((a, b) => a.start.getTime() - b.start.getTime() || a.doctorId.localeCompare(b.doctorId));
  return result;
}

/** Unique start times (first free doctor wins) for "any doctor" UIs. */
export function uniqueStarts(slots: Slot[]): Slot[] {
  const seen = new Set<number>();
  return slots.filter((s) => (seen.has(s.start.getTime()) ? false : (seen.add(s.start.getTime()), true)));
}
