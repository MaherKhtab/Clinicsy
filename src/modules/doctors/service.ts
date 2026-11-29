import { and, asc, count, eq } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { doctors, doctorServices } from "@/lib/db/schema";
import { notFound } from "@/lib/errors";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertActive, assertCan } from "@/modules/rbac/policy";
import { assertWithinLimit } from "@/modules/billing/entitlements";
import { audit } from "@/modules/audit/service";
import { doctorSchema } from "@/modules/clinics/validation";

export async function listDoctors(ctx: ClinicContext) {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.select().from(doctors).where(eq(doctors.clinicId, ctx.clinicId)).orderBy(asc(doctors.displayName));
    const links = await tx.select().from(doctorServices).where(eq(doctorServices.clinicId, ctx.clinicId));
    return rows.map((d) => ({ ...d, serviceIds: links.filter((l) => l.doctorId === d.id).map((l) => l.serviceId) }));
  });
}

export async function createDoctor(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "doctors.manage");
  assertActive(ctx);
  const { serviceIds, ...data } = doctorSchema.parse(input);
  return withTenant(ctx, async (tx) => {
    const [{ n } = { n: 0 }] = await tx.select({ n: count() }).from(doctors)
      .where(and(eq(doctors.clinicId, ctx.clinicId), eq(doctors.isActive, true)));
    await assertWithinLimit(tx, ctx.clinicId, "doctors", Number(n));
    const [d] = await tx.insert(doctors).values({ ...data, clinicId: ctx.clinicId }).returning();
    if (serviceIds.length) {
      // Composite FK (clinic_id, service_id) rejects services of other clinics.
      await tx.insert(doctorServices).values(serviceIds.map((serviceId) => ({ clinicId: ctx.clinicId, doctorId: d!.id, serviceId })));
    }
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "doctor.created", entityType: "doctor", entityId: d!.id });
    return d!;
  });
}

export async function updateDoctor(ctx: ClinicContext, doctorId: string, input: unknown) {
  assertCan(ctx, "doctors.manage");
  assertActive(ctx);
  const { serviceIds, ...data } = doctorSchema.parse(input);
  return withTenant(ctx, async (tx) => {
    const res = await tx.update(doctors).set(data)
      .where(and(eq(doctors.clinicId, ctx.clinicId), eq(doctors.id, doctorId))).returning({ id: doctors.id });
    if (res.length === 0) throw notFound("doctor");
    await tx.delete(doctorServices).where(and(eq(doctorServices.clinicId, ctx.clinicId), eq(doctorServices.doctorId, doctorId)));
    if (serviceIds.length) {
      await tx.insert(doctorServices).values(serviceIds.map((serviceId) => ({ clinicId: ctx.clinicId, doctorId, serviceId })));
    }
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "doctor.updated", entityType: "doctor", entityId: doctorId });
  });
}

export async function setDoctorActive(ctx: ClinicContext, doctorId: string, active: boolean) {
  assertCan(ctx, "doctors.manage");
  assertActive(ctx);
  return withTenant(ctx, async (tx) => {
    if (active) {
      const [{ n } = { n: 0 }] = await tx.select({ n: count() }).from(doctors)
        .where(and(eq(doctors.clinicId, ctx.clinicId), eq(doctors.isActive, true)));
      await assertWithinLimit(tx, ctx.clinicId, "doctors", Number(n));
    }
    await tx.update(doctors).set({ isActive: active }).where(and(eq(doctors.clinicId, ctx.clinicId), eq(doctors.id, doctorId)));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: active ? "doctor.activated" : "doctor.deactivated", entityType: "doctor", entityId: doctorId });
  });
}
