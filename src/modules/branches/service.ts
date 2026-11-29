import { and, asc, count, eq, isNull } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import { availabilityExceptions, branches, workingHours } from "@/lib/db/schema";
import { notFound } from "@/lib/errors";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertActive, assertBranchScope, assertCan } from "@/modules/rbac/policy";
import { assertWithinLimit } from "@/modules/billing/entitlements";
import { audit } from "@/modules/audit/service";
import { branchSchema, exceptionSchema, weeklyHoursSchema } from "@/modules/clinics/validation";

export async function listBranches(ctx: ClinicContext, opts: { activeOnly?: boolean } = {}) {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.select().from(branches)
      .where(opts.activeOnly ? and(eq(branches.clinicId, ctx.clinicId), eq(branches.isActive, true)) : eq(branches.clinicId, ctx.clinicId))
      .orderBy(asc(branches.createdAt));
    return ctx.branchIds ? rows.filter((b) => ctx.branchIds!.includes(b.id)) : rows;
  });
}

export async function createBranch(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "branches.manage");
  assertActive(ctx);
  const data = branchSchema.parse(input);
  return withTenant(ctx, async (tx) => {
    const [{ n } = { n: 0 }] = await tx.select({ n: count() }).from(branches)
      .where(and(eq(branches.clinicId, ctx.clinicId), eq(branches.isActive, true)));
    await assertWithinLimit(tx, ctx.clinicId, "branches", Number(n));
    const [b] = await tx.insert(branches).values({ ...data, clinicId: ctx.clinicId }).returning();
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "branch.created", entityType: "branch", entityId: b!.id });
    return b!;
  });
}

export async function updateBranch(ctx: ClinicContext, branchId: string, input: unknown) {
  assertCan(ctx, "branches.manage");
  assertActive(ctx);
  assertBranchScope(ctx, branchId);
  const data = branchSchema.parse(input);
  return withTenant(ctx, async (tx) => {
    const res = await tx.update(branches).set(data)
      .where(and(eq(branches.clinicId, ctx.clinicId), eq(branches.id, branchId))).returning({ id: branches.id });
    if (res.length === 0) throw notFound("branch");
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "branch.updated", entityType: "branch", entityId: branchId });
  });
}

export async function setBranchActive(ctx: ClinicContext, branchId: string, active: boolean) {
  assertCan(ctx, "branches.manage");
  assertActive(ctx);
  return withTenant(ctx, async (tx) => {
    if (active) {
      const [{ n } = { n: 0 }] = await tx.select({ n: count() }).from(branches)
        .where(and(eq(branches.clinicId, ctx.clinicId), eq(branches.isActive, true)));
      await assertWithinLimit(tx, ctx.clinicId, "branches", Number(n));
    }
    await tx.update(branches).set({ isActive: active }).where(and(eq(branches.clinicId, ctx.clinicId), eq(branches.id, branchId)));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: active ? "branch.activated" : "branch.deactivated", entityType: "branch", entityId: branchId });
  });
}

// ---------------------------------------------------------------------------
// Weekly hours (branch opening hours when doctorId=null, otherwise the doctor's schedule at that branch)
// ---------------------------------------------------------------------------
export async function getWeeklyHours(ctx: ClinicContext, branchId: string, doctorId: string | null) {
  return withTenant(ctx, (tx) =>
    tx.select().from(workingHours).where(and(
      eq(workingHours.clinicId, ctx.clinicId),
      eq(workingHours.branchId, branchId),
      doctorId ? eq(workingHours.doctorId, doctorId) : isNull(workingHours.doctorId),
    )).orderBy(asc(workingHours.weekday), asc(workingHours.startTime)),
  );
}

/** Replace the whole weekly template for one (branch, doctor?) scope atomically. */
export async function setWeeklyHours(ctx: ClinicContext, input: unknown) {
  const data = weeklyHoursSchema.parse(input);
  assertCan(ctx, data.doctorId ? "doctors.manage" : "branches.manage");
  assertActive(ctx);
  assertBranchScope(ctx, data.branchId);
  return withTenant(ctx, async (tx) => {
    const scope = and(
      eq(workingHours.clinicId, ctx.clinicId),
      eq(workingHours.branchId, data.branchId),
      data.doctorId ? eq(workingHours.doctorId, data.doctorId) : isNull(workingHours.doctorId),
    );
    await tx.delete(workingHours).where(scope);
    if (data.rows.length) {
      await tx.insert(workingHours).values(data.rows.map((r) => ({
        clinicId: ctx.clinicId, branchId: data.branchId, doctorId: data.doctorId,
        weekday: r.weekday, startTime: r.startTime, endTime: r.endTime, kind: r.kind,
      })));
    }
    await audit(tx, {
      clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "hours.updated",
      entityType: data.doctorId ? "doctor" : "branch", entityId: data.doctorId ?? data.branchId,
      metadata: { rows: data.rows.length },
    });
  });
}

// ---------------------------------------------------------------------------
// Exceptions: holidays, vacations, closures (or extra opening)
// ---------------------------------------------------------------------------
export async function listExceptions(ctx: ClinicContext) {
  return withTenant(ctx, (tx) =>
    tx.select().from(availabilityExceptions).where(eq(availabilityExceptions.clinicId, ctx.clinicId))
      .orderBy(asc(availabilityExceptions.startsAt)),
  );
}

export async function createException(ctx: ClinicContext, input: unknown) {
  const data = exceptionSchema.parse(input);
  assertCan(ctx, data.doctorId ? "doctors.manage" : "branches.manage");
  assertActive(ctx);
  if (data.branchId) assertBranchScope(ctx, data.branchId);
  return withTenant(ctx, async (tx) => {
    const [row] = await tx.insert(availabilityExceptions).values({ ...data, clinicId: ctx.clinicId }).returning();
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "exception.created", entityType: "availability_exception", entityId: row!.id });
    return row!;
  });
}

export async function deleteException(ctx: ClinicContext, id: string) {
  assertCan(ctx, "branches.manage");
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    await tx.delete(availabilityExceptions).where(and(eq(availabilityExceptions.clinicId, ctx.clinicId), eq(availabilityExceptions.id, id)));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "exception.deleted", entityType: "availability_exception", entityId: id });
  });
}
