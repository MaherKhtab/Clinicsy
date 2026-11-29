import { and, asc, eq } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { services } from "@/lib/db/schema";
import { notFound } from "@/lib/errors";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertActive, assertCan } from "@/modules/rbac/policy";
import { audit } from "@/modules/audit/service";
import { serviceSchema } from "@/modules/clinics/validation";

export async function listServices(ctx: ClinicContext) {
  return withTenant(ctx, (tx) =>
    tx.select().from(services).where(eq(services.clinicId, ctx.clinicId)).orderBy(asc(services.name)),
  );
}

export async function createService(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "services.manage");
  assertActive(ctx);
  const data = serviceSchema.parse(input);
  return withTenant(ctx, async (tx) => {
    const [s] = await tx.insert(services).values({ ...data, priceCents: data.priceCents ?? null, clinicId: ctx.clinicId }).returning();
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "service.created", entityType: "service", entityId: s!.id });
    return s!;
  });
}

export async function updateService(ctx: ClinicContext, serviceId: string, input: unknown) {
  assertCan(ctx, "services.manage");
  assertActive(ctx);
  const data = serviceSchema.parse(input);
  return withTenant(ctx, async (tx) => {
    const res = await tx.update(services).set({ ...data, priceCents: data.priceCents ?? null })
      .where(and(eq(services.clinicId, ctx.clinicId), eq(services.id, serviceId))).returning({ id: services.id });
    if (res.length === 0) throw notFound("service");
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "service.updated", entityType: "service", entityId: serviceId });
  });
}

export async function setServiceActive(ctx: ClinicContext, serviceId: string, active: boolean) {
  assertCan(ctx, "services.manage");
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    await tx.update(services).set({ isActive: active }).where(and(eq(services.clinicId, ctx.clinicId), eq(services.id, serviceId)));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: active ? "service.activated" : "service.deactivated", entityType: "service", entityId: serviceId });
  });
}
