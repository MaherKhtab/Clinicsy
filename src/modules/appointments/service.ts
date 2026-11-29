import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { withAnon, withTenant, type Tx } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";
import {
  appointmentAccessTokens, appointmentEvents, appointments, branches, clinics, doctors, notificationJobs,
  patients, services, type AppointmentStatus,
} from "@/lib/db/schema";
import { AppError, notFound, pgErrorCode, PG } from "@/lib/errors";
import { generateToken, hashToken } from "@/lib/crypto";
import { containsPattern } from "@/lib/sql-like";
import { DATE_RE, localDate } from "@/lib/time";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { appointmentScope, assertActive, assertAppointmentAccess, assertBranchScope, assertCan } from "@/modules/rbac/policy";
import { computeAvailableSlots } from "@/modules/availability/service";
import { findOrCreatePatient } from "@/modules/patients/service";
import { enqueueNotification, REMINDER_LEAD_MS } from "@/modules/notifications/queue";
import { audit } from "@/modules/audit/service";

export type Actor = { kind: "staff"; userId: string } | { kind: "patient" } | { kind: "system" };

const MIN = 60_000;
const ACTIVE: AppointmentStatus[] = ["pending", "confirmed"];

export const bookingSchema = z.object({
  branchId: z.string().uuid(),
  serviceId: z.string().uuid(),
  doctorId: z.string().uuid().nullable().optional(),
  startsAt: z.coerce.date(),
  patient: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(254),
    phone: z.string().trim().max(40).regex(/^[0-9+()\-\s]*$/).optional().or(z.literal("")).transform((v) => v || null),
    preferredLocale: z.enum(["ar", "de", "en"]).default("en"),
    consentMarketing: z.boolean().default(false),
  }),
  patientNote: z.string().trim().max(500).optional().transform((v) => v || null),
  /** GDPR: explicit consent to process the booking data is mandatory for public bookings. */
  consentPrivacy: z.literal(true),
});
export type BookingInput = z.infer<typeof bookingSchema>;

export const staffBookingSchema = bookingSchema.omit({ patient: true, consentPrivacy: true }).extend({
  patientId: z.string().uuid().optional(),
  patient: bookingSchema.shape.patient.optional(),
}).refine((d) => d.patientId || d.patient, "patient_required");

/** Serialise all writers for one doctor's calendar for the rest of the transaction. */
async function lockDoctor(tx: Tx, clinicId: string, doctorId: string) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${clinicId}:${doctorId}`}, 0))`);
}

function mapConflict(e: unknown): never {
  if (pgErrorCode(e) === PG.EXCLUSION) throw new AppError("SLOT_UNAVAILABLE", "slot_taken");
  throw e;
}

async function issueAccessToken(tx: Tx, clinicId: string, appointmentId: string, startsAt: Date) {
  const token = generateToken();
  await tx.insert(appointmentAccessTokens).values({
    tokenHash: hashToken(token), clinicId, appointmentId,
    // usable until 24h after the visit
    expiresAt: new Date(startsAt.getTime() + 24 * 60 * MIN),
  });
  return token;
}

async function logEvent(tx: Tx, clinicId: string, appointmentId: string, type: string, actor: Actor, data: Record<string, unknown> = {}) {
  await tx.insert(appointmentEvents).values({
    clinicId, appointmentId, type, actorKind: actor.kind,
    actorUserId: actor.kind === "staff" ? actor.userId : null, data,
  });
}

async function scheduleNotifications(
  tx: Tx, clinicId: string, appt: { id: string; startsAt: Date }, patient: { email: string | null; preferredLocale: "ar" | "de" | "en" },
  kind: "appointment_confirmation" | "appointment_rescheduled",
) {
  if (!patient.email) return;
  const startsIso = appt.startsAt.toISOString();
  await enqueueNotification(tx, {
    clinicId, kind, appointmentId: appt.id, recipientEmail: patient.email, locale: patient.preferredLocale,
    payload: { startsAt: startsIso }, dedupeKey: `appt:${appt.id}:${kind}:${startsIso}`,
  });
  const reminderAt = new Date(appt.startsAt.getTime() - REMINDER_LEAD_MS);
  if (reminderAt.getTime() > Date.now() + 5 * MIN) {
    await enqueueNotification(tx, {
      clinicId, kind: "appointment_reminder", appointmentId: appt.id, recipientEmail: patient.email,
      locale: patient.preferredLocale, runAt: reminderAt,
      payload: { startsAt: startsIso }, dedupeKey: `appt:${appt.id}:reminder:${startsIso}`,
    });
  }
}

/** Pending reminders for an old time slot must never fire. */
async function skipPendingReminders(tx: Tx, clinicId: string, appointmentId: string) {
  await tx.update(notificationJobs).set({ status: "skipped", lastError: "superseded" }).where(and(
    eq(notificationJobs.clinicId, clinicId), eq(notificationJobs.appointmentId, appointmentId),
    eq(notificationJobs.kind, "appointment_reminder"), eq(notificationJobs.status, "pending"),
  ));
}

interface CreateParams {
  clinicId: string;
  branchId: string;
  serviceId: string;
  doctorId: string | null;
  startsAt: Date;
  patientId: string;
  patientNote: string | null;
  source: "public" | "staff";
  actor: Actor;
}

/**
 * Atomic create: lock doctor → re-compute availability inside the transaction → insert. The
 * EXCLUDE constraint is the final guard if anything slips past (e.g. a different code path).
 */
async function createInTx(tx: Tx, p: CreateParams) {
  const [branch] = await tx.select({ timezone: branches.timezone }).from(branches)
    .where(and(eq(branches.clinicId, p.clinicId), eq(branches.id, p.branchId)));
  if (!branch) throw notFound("branch");
  const date = localDate(p.startsAt, branch.timezone);
  const enforce = p.source === "public";

  let candidates: string[];
  if (p.doctorId) candidates = [p.doctorId];
  else {
    const slots = await computeAvailableSlots(tx, { clinicId: p.clinicId, branchId: p.branchId, serviceId: p.serviceId, date, enforceBookingWindow: enforce });
    candidates = [...new Set(slots.filter((s) => s.start.getTime() === p.startsAt.getTime()).map((s) => s.doctorId))];
  }

  for (const doctorId of candidates) {
    await lockDoctor(tx, p.clinicId, doctorId);
    const slots = await computeAvailableSlots(tx, {
      clinicId: p.clinicId, branchId: p.branchId, serviceId: p.serviceId, doctorId, date, enforceBookingWindow: enforce,
    });
    if (!slots.some((s) => s.start.getTime() === p.startsAt.getTime())) continue;

    const [service] = await tx.select().from(services).where(and(eq(services.clinicId, p.clinicId), eq(services.id, p.serviceId)));
    if (!service || (p.source === "public" && !service.isPublic)) throw notFound("service");
    const endsAt = new Date(p.startsAt.getTime() + service.durationMinutes * MIN);
    const blockedUntil = new Date(endsAt.getTime() + service.bufferMinutes * MIN);
    const [appt] = await tx.insert(appointments).values({
      clinicId: p.clinicId, branchId: p.branchId, doctorId, serviceId: p.serviceId, patientId: p.patientId,
      startsAt: p.startsAt, endsAt, blockedUntil, status: "confirmed", source: p.source, patientNote: p.patientNote,
      createdByUserId: p.actor.kind === "staff" ? p.actor.userId : null,
    }).returning().catch(mapConflict);
    await logEvent(tx, p.clinicId, appt!.id, "created", p.actor, { startsAt: p.startsAt.toISOString(), doctorId, source: p.source });
    return appt!;
  }
  throw new AppError("SLOT_UNAVAILABLE", "slot_taken");
}

/** Public booking from the clinic website (no account required). Returns a self-service token. */
export async function bookPublic(clinicId: string, input: unknown) {
  const data = bookingSchema.parse(input);
  return withTenant({ clinicId }, async (tx) => {
    const [clinic] = await tx.select({ status: clinics.status }).from(clinics).where(eq(clinics.id, clinicId));
    if (!clinic || clinic.status !== "active") throw notFound("clinic");
    const patient = await findOrCreatePatient(tx, clinicId, { ...data.patient, email: data.patient.email });
    const appt = await createInTx(tx, {
      clinicId, branchId: data.branchId, serviceId: data.serviceId, doctorId: data.doctorId ?? null,
      startsAt: data.startsAt, patientId: patient.id, patientNote: data.patientNote, source: "public", actor: { kind: "patient" },
    });
    await scheduleNotifications(tx, clinicId, appt, patient, "appointment_confirmation");
    const token = await issueAccessToken(tx, clinicId, appt.id, appt.startsAt);
    return { appointmentId: appt.id, startsAt: appt.startsAt, manageToken: token };
  });
}

export async function bookByStaff(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "appointments.create");
  assertActive(ctx);
  const data = staffBookingSchema.parse(input);
  assertBranchScope(ctx, data.branchId);
  return withTenant(ctx, async (tx) => {
    let patientId = data.patientId;
    let patient: { email: string | null; preferredLocale: "ar" | "de" | "en" };
    if (patientId) {
      const [p] = await tx.select().from(patients).where(and(eq(patients.clinicId, ctx.clinicId), eq(patients.id, patientId)));
      if (!p || p.deletedAt) throw notFound("patient");
      patient = p;
    } else {
      const p = await findOrCreatePatient(tx, ctx.clinicId, data.patient!);
      patientId = p.id;
      patient = p;
    }
    const appt = await createInTx(tx, {
      clinicId: ctx.clinicId, branchId: data.branchId, serviceId: data.serviceId, doctorId: data.doctorId ?? null,
      startsAt: data.startsAt, patientId, patientNote: data.patientNote, source: "staff", actor: { kind: "staff", userId: ctx.userId },
    });
    if (ctx.roleKey === "doctor" && ctx.doctorId && appt.doctorId !== ctx.doctorId) throw new AppError("FORBIDDEN", "record-scope");
    await scheduleNotifications(tx, ctx.clinicId, appt, patient, "appointment_confirmation");
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "appointment.created", entityType: "appointment", entityId: appt.id });
    return appt;
  });
}

async function rescheduleInTx(tx: Tx, clinicId: string, appointmentId: string, newStart: Date, actor: Actor, enforce: boolean) {
  const [appt] = await tx.select().from(appointments).where(and(eq(appointments.clinicId, clinicId), eq(appointments.id, appointmentId)));
  if (!appt) throw notFound("appointment");
  if (!ACTIVE.includes(appt.status)) throw new AppError("CONFLICT", "appointment_not_active");
  const [branch] = await tx.select({ timezone: branches.timezone }).from(branches).where(and(eq(branches.clinicId, clinicId), eq(branches.id, appt.branchId)));
  await lockDoctor(tx, clinicId, appt.doctorId);
  const slots = await computeAvailableSlots(tx, {
    clinicId, branchId: appt.branchId, serviceId: appt.serviceId, doctorId: appt.doctorId,
    date: localDate(newStart, branch!.timezone), enforceBookingWindow: enforce, excludeAppointmentId: appt.id,
  });
  if (!slots.some((s) => s.start.getTime() === newStart.getTime())) throw new AppError("SLOT_UNAVAILABLE", "slot_taken");
  const duration = appt.endsAt.getTime() - appt.startsAt.getTime();
  const buffer = appt.blockedUntil.getTime() - appt.endsAt.getTime();
  const endsAt = new Date(newStart.getTime() + duration);
  const [updated] = await tx.update(appointments).set({
    startsAt: newStart, endsAt, blockedUntil: new Date(endsAt.getTime() + buffer), updatedAt: new Date(),
  }).where(eq(appointments.id, appt.id)).returning().catch(mapConflict);
  await logEvent(tx, clinicId, appt.id, "rescheduled", actor, { from: appt.startsAt.toISOString(), to: newStart.toISOString() });
  await skipPendingReminders(tx, clinicId, appt.id);
  const [patient] = await tx.select().from(patients).where(eq(patients.id, appt.patientId));
  if (patient) await scheduleNotifications(tx, clinicId, updated!, patient, "appointment_rescheduled");
  return updated!;
}

async function cancelInTx(tx: Tx, clinicId: string, appointmentId: string, actor: Actor, reason: string | null) {
  const [appt] = await tx.select().from(appointments).where(and(eq(appointments.clinicId, clinicId), eq(appointments.id, appointmentId)));
  if (!appt) throw notFound("appointment");
  if (!ACTIVE.includes(appt.status)) throw new AppError("CONFLICT", "appointment_not_active");
  await tx.update(appointments).set({ status: "cancelled", cancelReason: reason, updatedAt: new Date() }).where(eq(appointments.id, appt.id));
  await logEvent(tx, clinicId, appt.id, "cancelled", actor, { reason });
  await skipPendingReminders(tx, clinicId, appt.id);
  await tx.update(appointmentAccessTokens).set({ revokedAt: new Date() })
    .where(and(eq(appointmentAccessTokens.clinicId, clinicId), eq(appointmentAccessTokens.appointmentId, appt.id)));
  const [patient] = await tx.select().from(patients).where(eq(patients.id, appt.patientId));
  if (patient?.email) {
    await enqueueNotification(tx, {
      clinicId, kind: "appointment_cancelled", appointmentId: appt.id, recipientEmail: patient.email,
      locale: patient.preferredLocale, payload: { startsAt: appt.startsAt.toISOString() }, dedupeKey: `appt:${appt.id}:cancelled`,
    });
  }
}

async function loadScoped(tx: Tx, ctx: ClinicContext, appointmentId: string, perm: Parameters<typeof assertAppointmentAccess>[1]) {
  const [appt] = await tx.select({ branchId: appointments.branchId, doctorId: appointments.doctorId })
    .from(appointments).where(and(eq(appointments.clinicId, ctx.clinicId), eq(appointments.id, appointmentId)));
  if (!appt) throw notFound("appointment");
  assertAppointmentAccess(ctx, perm, appt);
}

export async function rescheduleByStaff(ctx: ClinicContext, appointmentId: string, newStart: Date) {
  assertActive(ctx);
  return withTenant(ctx, async (tx) => {
    await loadScoped(tx, ctx, appointmentId, "appointments.update");
    const res = await rescheduleInTx(tx, ctx.clinicId, appointmentId, newStart, { kind: "staff", userId: ctx.userId }, false);
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "appointment.rescheduled", entityType: "appointment", entityId: appointmentId });
    return res;
  });
}

export async function cancelByStaff(ctx: ClinicContext, appointmentId: string, reason: string | null) {
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    await loadScoped(tx, ctx, appointmentId, "appointments.cancel");
    await cancelInTx(tx, ctx.clinicId, appointmentId, { kind: "staff", userId: ctx.userId }, reason?.slice(0, 300) ?? null);
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "appointment.cancelled", entityType: "appointment", entityId: appointmentId });
  });
}

const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "no_show"],
  completed: [],
  no_show: ["completed"],
  cancelled: [],
};

export function canTransition(from: AppointmentStatus, to: AppointmentStatus) {
  return STATUS_TRANSITIONS[from].includes(to);
}

export async function setStatusByStaff(ctx: ClinicContext, appointmentId: string, status: "confirmed" | "completed" | "no_show") {
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    await loadScoped(tx, ctx, appointmentId, "appointments.update");
    const [appt] = await tx.select().from(appointments).where(eq(appointments.id, appointmentId));
    if (!canTransition(appt!.status, status)) throw new AppError("CONFLICT", "invalid_status_transition");
    await tx.update(appointments).set({ status, updatedAt: new Date() }).where(eq(appointments.id, appointmentId));
    await logEvent(tx, ctx.clinicId, appointmentId, `status.${status}`, { kind: "staff", userId: ctx.userId }, { from: appt!.status });
  });
}

export const listQuerySchema = z.object({
  from: z.string().regex(DATE_RE),
  to: z.string().regex(DATE_RE),
  doctorId: z.string().uuid().optional(),
  branchId: z.string().uuid().optional(),
});

export async function listAppointments(ctx: ClinicContext, range: { from: Date; to: Date; doctorId?: string; branchId?: string }) {
  assertCan(ctx, "appointments.read");
  const scope = appointmentScope(ctx);
  return withTenant(ctx, (tx) =>
    tx.select({
      id: appointments.id, startsAt: appointments.startsAt, endsAt: appointments.endsAt, status: appointments.status,
      source: appointments.source, branchId: appointments.branchId, doctorId: appointments.doctorId,
      doctorName: doctors.displayName, serviceName: services.name, patientName: patients.fullName, patientId: patients.id,
      branchName: branches.name,
    })
      .from(appointments)
      .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(patients, eq(patients.id, appointments.patientId))
      .innerJoin(branches, eq(branches.id, appointments.branchId))
      .where(and(
        eq(appointments.clinicId, ctx.clinicId),
        gte(appointments.startsAt, range.from),
        lt(appointments.startsAt, range.to),
        range.doctorId ? eq(appointments.doctorId, range.doctorId) : undefined,
        range.branchId ? eq(appointments.branchId, range.branchId) : undefined,
        scope.doctorId ? eq(appointments.doctorId, scope.doctorId) : undefined,
        scope.branchIds ? inArray(appointments.branchId, [...scope.branchIds]) : undefined,
      ))
      .orderBy(asc(appointments.startsAt)),
  );
}

export async function getAppointmentDetail(ctx: ClinicContext, appointmentId: string) {
  return withTenant(ctx, async (tx) => {
    await loadScoped(tx, ctx, appointmentId, "appointments.read");
    const [row] = await tx.select({
      appt: appointments, doctorName: doctors.displayName, serviceName: services.name,
      patientName: patients.fullName, patientEmail: patients.email, patientPhone: patients.phone, branchName: branches.name,
      branchTz: branches.timezone,
    })
      .from(appointments)
      .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(patients, eq(patients.id, appointments.patientId))
      .innerJoin(branches, eq(branches.id, appointments.branchId))
      .where(eq(appointments.id, appointmentId));
    const events = await tx.select().from(appointmentEvents)
      .where(and(eq(appointmentEvents.clinicId, ctx.clinicId), eq(appointmentEvents.appointmentId, appointmentId)))
      .orderBy(desc(appointmentEvents.createdAt));
    return { ...row!, events };
  });
}

// ---------------------------------------------------------------------------
// Patient self-service via secure, expiring link
// ---------------------------------------------------------------------------
export async function resolveManageToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const hash = hashToken(token);
  return withAnon(async (tx) => {
    const res = await tx.execute(sql`SELECT * FROM resolve_appointment_token(${hash})`);
    return rowsOf<{ clinic_id: string; appointment_id: string }>(res)[0] ?? null;
  });
}

export async function getManagedAppointment(token: string) {
  const ref = await resolveManageToken(token);
  if (!ref) throw new AppError("INVALID_TOKEN", "invalid_or_expired_link");
  return withTenant({ clinicId: ref.clinic_id }, async (tx) => {
    const [row] = await tx.select({
      id: appointments.id, startsAt: appointments.startsAt, endsAt: appointments.endsAt, status: appointments.status,
      branchId: appointments.branchId, serviceId: appointments.serviceId, doctorId: appointments.doctorId,
      doctorName: doctors.displayName, serviceName: services.name, branchName: branches.name, branchTz: branches.timezone,
      branchAddress: branches.address, clinicName: clinics.name, clinicSlug: clinics.slug, clinicId: clinics.id,
      patientLocale: patients.preferredLocale,
    })
      .from(appointments)
      .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(branches, eq(branches.id, appointments.branchId))
      .innerJoin(clinics, eq(clinics.id, appointments.clinicId))
      .innerJoin(patients, eq(patients.id, appointments.patientId))
      .where(and(eq(appointments.clinicId, ref.clinic_id), eq(appointments.id, ref.appointment_id)));
    if (!row) throw new AppError("INVALID_TOKEN", "invalid_or_expired_link");
    return row;
  });
}

export async function cancelByPatient(token: string) {
  const ref = await resolveManageToken(token);
  if (!ref) throw new AppError("INVALID_TOKEN", "invalid_or_expired_link");
  await withTenant({ clinicId: ref.clinic_id }, async (tx) => {
    const [appt] = await tx.select({ startsAt: appointments.startsAt }).from(appointments).where(eq(appointments.id, ref.appointment_id));
    if (!appt || appt.startsAt.getTime() <= Date.now()) throw new AppError("CONFLICT", "too_late_to_cancel");
    await cancelInTx(tx, ref.clinic_id, ref.appointment_id, { kind: "patient" }, "cancelled_by_patient");
  });
}

export async function rescheduleByPatient(token: string, newStart: Date) {
  const ref = await resolveManageToken(token);
  if (!ref) throw new AppError("INVALID_TOKEN", "invalid_or_expired_link");
  return withTenant({ clinicId: ref.clinic_id }, async (tx) => {
    const res = await rescheduleInTx(tx, ref.clinic_id, ref.appointment_id, newStart, { kind: "patient" }, true);
    // keep the link valid until after the new visit time
    await tx.update(appointmentAccessTokens).set({ expiresAt: new Date(res.startsAt.getTime() + 24 * 60 * MIN) })
      .where(and(eq(appointmentAccessTokens.clinicId, ref.clinic_id), eq(appointmentAccessTokens.appointmentId, ref.appointment_id)));
    return res;
  });
}

/** Worker helper: fresh link per e-mail so raw tokens are never stored at rest. */
export { issueAccessToken };

// ---------------------------------------------------------------------------
// Search (P1-5): patient name / e-mail / phone, newest first, same record scope as listings
// ---------------------------------------------------------------------------
export const searchSchema = z.string().trim().min(2).max(100);

export async function searchAppointments(ctx: ClinicContext, rawQuery: string, limit = 50) {
  assertCan(ctx, "appointments.read");
  const q = searchSchema.parse(rawQuery);
  const pattern = containsPattern(q); // user input is matched literally
  const scope = appointmentScope(ctx);
  return withTenant(ctx, (tx) =>
    tx.select({
      id: appointments.id, startsAt: appointments.startsAt, status: appointments.status, doctorId: appointments.doctorId,
      doctorName: doctors.displayName, serviceName: services.name, patientName: patients.fullName, branchName: branches.name,
    })
      .from(appointments)
      .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(patients, eq(patients.id, appointments.patientId))
      .innerJoin(branches, eq(branches.id, appointments.branchId))
      .where(and(
        eq(appointments.clinicId, ctx.clinicId),
        sql`(${patients.fullName} ILIKE ${pattern} OR ${patients.email} ILIKE ${pattern} OR ${patients.phone} ILIKE ${pattern})`,
        scope.doctorId ? eq(appointments.doctorId, scope.doctorId) : undefined,
        scope.branchIds ? inArray(appointments.branchId, [...scope.branchIds]) : undefined,
      ))
      .orderBy(desc(appointments.startsAt))
      .limit(Math.min(limit, 100)),
  );
}
