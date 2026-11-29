import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { withTenant, type Tx } from "@/lib/db/tenant";
import { containsPattern } from "@/lib/sql-like";
import { appointments, patients, services, doctors } from "@/lib/db/schema";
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
    const term = q?.trim();
    const where = term
      ? and(active(ctx.clinicId), or(ilike(patients.fullName, containsPattern(term)), ilike(patients.email, containsPattern(term)), ilike(patients.phone, containsPattern(term))))
      : active(ctx.clinicId);
    return tx.select().from(patients).where(where).orderBy(desc(patients.createdAt)).limit(200);
  });
}

export async function getPatient(ctx: ClinicContext, patientId: string) {
  assertCan(ctx, "patients.read");
  return withTenant(ctx, async (tx) => {
    const [p] = await tx.select().from(patients).where(and(active(ctx.clinicId), eq(patients.id, patientId)));
    if (!p) throw notFound("patient");
    const history = await tx
      .select({ id: appointments.id, startsAt: appointments.startsAt, status: appointments.status, serviceName: services.name, doctorName: doctors.displayName })
      .from(appointments)
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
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

/** Used by booking: re-use the clinic's patient with this e-mail, or create one. */
export async function findOrCreatePatient(
  tx: Tx, clinicId: string,
  data: { fullName: string; email: string; phone: string | null; preferredLocale: "ar" | "de" | "en"; consentMarketing?: boolean },
) {
  const [existing] = await tx.select().from(patients)
    .where(and(active(clinicId), sql`lower(${patients.email}) = ${data.email.toLowerCase()}`)).limit(1);
  if (existing) {
    if (data.phone && !existing.phone) {
      await tx.update(patients).set({ phone: data.phone, updatedAt: new Date() }).where(eq(patients.id, existing.id));
    }
    return existing;
  }
  const [p] = await tx.insert(patients).values({
    clinicId, fullName: data.fullName, email: data.email.toLowerCase(), phone: data.phone,
    preferredLocale: data.preferredLocale, consentPrivacyAt: new Date(), consentMarketing: data.consentMarketing ?? false,
  }).returning();
  return p!;
}
