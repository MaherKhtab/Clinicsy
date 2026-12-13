import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { withTenant, type Tx } from "@/lib/db/tenant";
import { containsPattern } from "@/lib/sql-like";
import { appointments, branches, patients, services, doctors } from "@/lib/db/schema";
import { AppError, notFound, pgErrorCode, PG } from "@/lib/errors";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertActive, assertCan } from "@/modules/rbac/policy";
import { audit } from "@/modules/audit/service";

/**
 * Administrative patient data ONLY (Privacy-by-Design): identity, contact, language, consents and a
 * short administrative note. There are intentionally no fields for diagnoses, findings or prescriptions.
 */
export const patientSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254).optional().or(z.literal("")).transform((v) => v || null),
  phone: z.string().trim().max(40).regex(/^[0-9+()\-\s]*$/).optional().or(z.literal("")).transform((v) => v || null),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")).transform((v) => v || null),
  preferredLocale: z.enum(["ar", "de", "en"]).default("en"),
  consentMarketing: z.coerce.boolean().default(false),
  adminNote: z.string().trim().max(500).optional().or(z.literal("")).transform((v) => v || null),
});

const active = (clinicId: string) => and(eq(patients.clinicId, clinicId), isNull(patients.deletedAt));

export async function listPatients(ctx: ClinicContext, q?: string) {
  assertCan(ctx, "patients.read");
  return withTenant(ctx, (tx) => {
    return tx.select().from(patients).where(searchWhere(ctx.clinicId, q)).orderBy(desc(patients.createdAt)).limit(200);
  });
}

const searchWhere = (clinicId: string, q?: string) => {
  const term = q?.trim();
  return term
    ? and(active(clinicId), or(ilike(patients.fullName, containsPattern(term)), ilike(patients.email, containsPattern(term)), ilike(patients.phone, containsPattern(term))))
    : active(clinicId);
};

/**
 * The patients list and files: administrative fields plus counts from the appointments (visits = completed,
 * no-shows, cancellations), the last visit and the next live appointment. Clinic-wide, like listPatients.
 */
export async function listPatientsOverview(ctx: ClinicContext, q?: string) {
  assertCan(ctx, "patients.read");
  return withTenant(ctx, async (tx) => {
    const stats = tx.select({
      patientId: appointments.patientId,
      visits: sql<number>`count(*) filter (where ${appointments.status} = 'completed')`.mapWith(Number).as("visits"),
      noShows: sql<number>`count(*) filter (where ${appointments.status} = 'no_show')`.mapWith(Number).as("no_shows"),
      cancelled: sql<number>`count(*) filter (where ${appointments.status} = 'cancelled')`.mapWith(Number).as("cancelled"),
      lastVisitAt: sql<string | null>`max(${appointments.startsAt}) filter (where ${appointments.status} = 'completed')`.as("last_visit_at"),
      nextAt: sql<string | null>`min(${appointments.startsAt}) filter (where ${appointments.status} in ('pending', 'confirmed') and ${appointments.startsAt} > now())`.as("next_at"),
    }).from(appointments).where(eq(appointments.clinicId, ctx.clinicId)).groupBy(appointments.patientId).as("stats");
    const rows = await tx.select({
      id: patients.id, fullName: patients.fullName, email: patients.email, phone: patients.phone, dateOfBirth: patients.dateOfBirth,
      preferredLocale: patients.preferredLocale, consentMarketing: patients.consentMarketing, createdAt: patients.createdAt,
      visits: stats.visits, noShows: stats.noShows, cancelled: stats.cancelled, lastVisitAt: stats.lastVisitAt, nextAt: stats.nextAt,
    }).from(patients).leftJoin(stats, eq(stats.patientId, patients.id))
      .where(searchWhere(ctx.clinicId, q)).orderBy(desc(patients.createdAt)).limit(1000);
    const date = (v: string | Date | null) => (v === null ? null : new Date(v));
    return rows.map((r) => ({ ...r, visits: Number(r.visits ?? 0), noShows: Number(r.noShows ?? 0), cancelled: Number(r.cancelled ?? 0), lastVisitAt: date(r.lastVisitAt), nextAt: date(r.nextAt) }));
  });
}

export async function getPatient(ctx: ClinicContext, patientId: string) {
  assertCan(ctx, "patients.read");
  return withTenant(ctx, async (tx) => {
    const [p] = await tx.select().from(patients).where(and(active(ctx.clinicId), eq(patients.id, patientId)));
    if (!p) throw notFound("patient");
    const history = await tx
      .select({ id: appointments.id, startsAt: appointments.startsAt, endsAt: appointments.endsAt, status: appointments.status, serviceName: services.name, doctorName: doctors.displayName, branchName: branches.name })
      .from(appointments)
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
      .innerJoin(branches, eq(branches.id, appointments.branchId))
      .where(and(eq(appointments.clinicId, ctx.clinicId), eq(appointments.patientId, patientId)))
      .orderBy(desc(appointments.startsAt));
    return { patient: p, history };
  });
}

export async function createPatient(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "patients.manage");
  assertActive(ctx);
  const data = patientSchema.parse(input);
  try {
    return await withTenant(ctx, async (tx) => {
      // Family members may share an e-mail; the same e-mail AND name is the same person (0008_frontend_alignment.sql).
      if (data.email) {
        await lockIdentity(tx, ctx.clinicId, data.email);
        if (await findSamePerson(tx, ctx.clinicId, data.email, data.fullName)) throw new AppError("CONFLICT", "patient_email_exists");
      }
      const [p] = await tx.insert(patients).values({ ...data, clinicId: ctx.clinicId, consentPrivacyAt: new Date() }).returning();
      await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "patient.created", entityType: "patient", entityId: p!.id });
      return p!;
    });
  } catch (e) {
    if (pgErrorCode(e) === PG.UNIQUE) throw new AppError("CONFLICT", "patient_email_exists");
    throw e;
  }
}

export async function updatePatient(ctx: ClinicContext, patientId: string, input: unknown) {
  assertCan(ctx, "patients.manage");
  assertActive(ctx);
  const data = patientSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    const res = await tx.update(patients).set({ ...data, updatedAt: new Date() })
      .where(and(active(ctx.clinicId), eq(patients.id, patientId))).returning({ id: patients.id });
    if (!res.length) throw notFound("patient");
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "patient.updated", entityType: "patient", entityId: patientId });
  });
}

/** GDPR Art. 17: irreversible anonymisation. Appointment rows stay (for the clinic's schedule history). */
export async function erasePatient(ctx: ClinicContext, patientId: string) {
  assertCan(ctx, "patients.manage");
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    const res = await tx.update(patients).set({
      fullName: "—", email: null, phone: null, dateOfBirth: null, adminNote: null,
      consentMarketing: false, deletedAt: new Date(), updatedAt: new Date(),
    }).where(and(active(ctx.clinicId), eq(patients.id, patientId))).returning({ id: patients.id });
    if (!res.length) throw notFound("patient");
    await tx.update(appointments).set({ patientNote: null })
      .where(and(eq(appointments.clinicId, ctx.clinicId), eq(appointments.patientId, patientId)));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "patient.erased", entityType: "patient", entityId: patientId });
  });
}

/** GDPR Art. 15/20: machine-readable export of everything stored about the patient. */
export async function exportPatient(ctx: ClinicContext, patientId: string) {
  const data = await getPatient(ctx, patientId);
  await withTenant(ctx, (tx) => audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "patient.exported", entityType: "patient", entityId: patientId }));
  return { exportedAt: new Date().toISOString(), clinic: ctx.clinic.name, ...data };
}

/** Serialises creation of one identity, so two concurrent bookings of a new patient cannot create twins. */
async function lockIdentity(tx: Tx, clinicId: string, email: string) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`patient:${clinicId}:${email.toLowerCase()}`}, 0))`);
}

/** Same person = same e-mail and same name (case and spacing ignored). A shared family e-mail is not enough. */
async function findSamePerson(tx: Tx, clinicId: string, email: string, fullName: string) {
  const [existing] = await tx.select().from(patients).where(and(
    active(clinicId),
    sql`lower(${patients.email}) = ${email.toLowerCase()}`,
    sql`lower(regexp_replace(trim(${patients.fullName}), '\\s+', ' ', 'g')) = ${fullName.trim().replace(/\s+/g, " ").toLowerCase()}`,
  )).limit(1);
  return existing;
}

/**
 * Used by booking: re-use the clinic's patient with this e-mail AND name, or create one.
 * Staff bookings may have no e-mail (walk-in, phone): then a new patient is always created; staff pick an
 * existing patient by id instead.
 */
export async function findOrCreatePatient(
  tx: Tx, clinicId: string,
  data: { fullName: string; email: string | null; phone: string | null; preferredLocale: "ar" | "de" | "en"; consentMarketing?: boolean },
) {
  if (data.email) {
    await lockIdentity(tx, clinicId, data.email);
    const existing = await findSamePerson(tx, clinicId, data.email, data.fullName);
    if (existing) {
      if (data.phone && !existing.phone) {
        await tx.update(patients).set({ phone: data.phone, updatedAt: new Date() }).where(eq(patients.id, existing.id));
      }
      return existing;
    }
  }
  const [p] = await tx.insert(patients).values({
    clinicId, fullName: data.fullName, email: data.email?.toLowerCase() ?? null, phone: data.phone,
    preferredLocale: data.preferredLocale, consentPrivacyAt: new Date(), consentMarketing: data.consentMarketing ?? false,
  }).returning();
  return p!;
}
