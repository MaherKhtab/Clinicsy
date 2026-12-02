import { and, eq } from "drizzle-orm";
import { withTenant, withUser, type Tx } from "@/lib/db/tenant";
import { clinics, clinicMemberships, rolePermissions, roles, users } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { ClinicContext, Permission } from "./permissions";

/**
 * Resolves who the user is INSIDE a clinic, entirely server-side: the clinic is looked up by slug,
 * then membership + role permissions are read under that tenant's RLS context. Nothing about role
 * or clinic id is taken from the client.
 */
export async function loadClinicContext(userId: string, clinicSlug: string): Promise<ClinicContext> {
  const clinic = await withUser(userId, async (tx) => {
    const [c] = await tx.select().from(clinics).where(eq(clinics.slug, clinicSlug)).limit(1);
    return c;
  });
  if (!clinic) throw new AppError("NOT_FOUND", "clinic not found");
  return withTenant({ clinicId: clinic.id, userId }, (tx) => buildContext(tx, clinic, userId));
}

export async function loadClinicContextById(userId: string, clinicId: string): Promise<ClinicContext> {
  return withTenant({ clinicId, userId }, async (tx) => {
    const [clinic] = await tx.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
    if (!clinic) throw new AppError("NOT_FOUND", "clinic not found");
    return buildContext(tx, clinic, userId);
  });
}

async function buildContext(tx: Tx, clinic: typeof clinics.$inferSelect, userId: string): Promise<ClinicContext> {
  const [m] = await tx
    .select({
      id: clinicMemberships.id,
      roleId: clinicMemberships.roleId,
      roleKey: roles.key,
      branchIds: clinicMemberships.branchIds,
      doctorId: clinicMemberships.doctorId,
    })
    .from(clinicMemberships)
    .innerJoin(roles, eq(roles.id, clinicMemberships.roleId))
    .where(and(
      eq(clinicMemberships.clinicId, clinic.id),
      eq(clinicMemberships.userId, userId),
      eq(clinicMemberships.status, "active"),
    ))
    .limit(1);
  // Same error for "no such clinic" and "not a member": do not leak clinic existence.
  if (!m) throw new AppError("NOT_FOUND", "clinic not found");
  const [me] = await tx.select({ v: users.emailVerifiedAt }).from(users).where(eq(users.id, userId)).limit(1);
  const perms = await tx
    .select({ key: rolePermissions.permissionKey })
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, m.roleId));
  return {
    clinicId: clinic.id,
    clinic: {
      id: clinic.id,
      slug: clinic.slug,
      name: clinic.name,
      timezone: clinic.timezone,
      defaultLocale: clinic.defaultLocale,
      currency: clinic.currency,
      status: clinic.status,
      onboardingStep: clinic.onboardingStep,
      onboardingCompletedAt: clinic.onboardingCompletedAt,
    },
    userId,
    membershipId: m.id,
    roleKey: m.roleKey,
    permissions: new Set(perms.map((p) => p.key as Permission)),
    branchIds: m.branchIds && m.branchIds.length > 0 ? m.branchIds : null,
    doctorId: m.doctorId,
    emailVerified: Boolean(me?.v),
  };
}

/** Clinics the user belongs to (RLS policy member_self_read). */
export async function listMyClinics(userId: string) {
  return withUser(userId, (tx) =>
    tx
      .select({ id: clinics.id, slug: clinics.slug, name: clinics.name, roleKey: roles.key, status: clinics.status })
      .from(clinicMemberships)
      .innerJoin(clinics, eq(clinics.id, clinicMemberships.clinicId))
      .innerJoin(roles, eq(roles.id, clinicMemberships.roleId))
      .where(and(eq(clinicMemberships.userId, userId), eq(clinicMemberships.status, "active"))),
  );
}
