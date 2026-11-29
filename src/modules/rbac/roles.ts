import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { withTenant, type Tx } from "@/lib/db/tenant";
import { clinicMemberships, invitations, rolePermissions, roles } from "@/lib/db/schema";
import { AppError, notFound, pgErrorCode, PG } from "@/lib/errors";
import { audit } from "@/modules/audit/service";
import { PERMISSIONS, type ClinicContext, type Permission } from "./permissions";
import { assertActive, assertCan } from "./policy";

export const roleSchema = z.object({
  name: z.string().trim().min(2).max(60),
  permissions: z.array(z.enum(PERMISSIONS)).min(1).max(PERMISSIONS.length),
});

/** Only owners and admins design roles. */
function assertCanManageRoles(ctx: ClinicContext) {
  assertCan(ctx, "staff.invite");
  assertCan(ctx, "settings.manage");
  assertActive(ctx);
}

/** No privilege escalation: you can only hand out permissions you hold yourself. */
export function assertGrantable(ctx: ClinicContext, perms: readonly string[]) {
  const missing = perms.filter((p) => !ctx.permissions.has(p as Permission));
  if (missing.length) throw new AppError("FORBIDDEN", "cannot_grant_permissions", { missing });
}

async function permsOf(tx: Tx, roleId: string): Promise<Permission[]> {
  const rows = await tx.select({ k: rolePermissions.permissionKey }).from(rolePermissions).where(eq(rolePermissions.roleId, roleId));
  return rows.map((r) => r.k as Permission);
}

export async function listRoles(ctx: ClinicContext) {
  assertCan(ctx, "staff.invite");
  return withTenant(ctx, async (tx) => {
    const rows = await tx.select().from(roles)
      .where(or(isNull(roles.clinicId), eq(roles.clinicId, ctx.clinicId))).orderBy(asc(roles.isSystem), asc(roles.name));
    const perms = await tx.select().from(rolePermissions).where(inArray(rolePermissions.roleId, rows.map((r) => r.id)));
    return rows.map((r) => ({
      id: r.id, key: r.key, name: r.name, isSystem: r.clinicId === null,
      permissions: perms.filter((p) => p.roleId === r.id).map((p) => p.permissionKey as Permission),
    }));
  });
}

/** Resolve a role reference from a form: a system role key ("receptionist") or a clinic role id. */
export async function resolveAssignableRole(tx: Tx, ctx: ClinicContext, ref: string) {
  const isId = z.string().uuid().safeParse(ref).success;
  const [role] = await tx.select().from(roles).where(isId
    ? and(eq(roles.id, ref), or(isNull(roles.clinicId), eq(roles.clinicId, ctx.clinicId)))
    : and(eq(roles.key, ref), isNull(roles.clinicId)));
  if (!role) throw notFound("role");
  if (role.clinicId === null && role.key === "owner") throw new AppError("FORBIDDEN", "cannot_assign_owner");
  assertGrantable(ctx, await permsOf(tx, role.id));
  return role;
}

export async function createRole(ctx: ClinicContext, input: unknown) {
  assertCanManageRoles(ctx);
  const data = roleSchema.parse(input);
  assertGrantable(ctx, data.permissions);
  return withTenant(ctx, async (tx) => {
    const [role] = await tx.insert(roles).values({
      clinicId: ctx.clinicId, key: `custom-${randomBytes(4).toString("hex")}`, name: data.name, isSystem: false,
    }).returning();
    await tx.insert(rolePermissions).values(data.permissions.map((p) => ({ roleId: role!.id, permissionKey: p })));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "role.created", entityType: "role", entityId: role!.id, metadata: { permissions: data.permissions } });
    return role!;
  });
}

export async function updateRole(ctx: ClinicContext, roleId: string, input: unknown) {
  assertCanManageRoles(ctx);
  const data = roleSchema.parse(input);
  assertGrantable(ctx, data.permissions);
  await withTenant(ctx, async (tx) => {
    // RLS hides other clinics' roles; system roles have clinic_id NULL and are excluded here.
    const res = await tx.update(roles).set({ name: data.name })
      .where(and(eq(roles.id, roleId), eq(roles.clinicId, ctx.clinicId))).returning({ id: roles.id });
    if (!res.length) throw notFound("role");
    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    await tx.insert(rolePermissions).values(data.permissions.map((p) => ({ roleId, permissionKey: p })));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "role.updated", entityType: "role", entityId: roleId, metadata: { permissions: data.permissions } });
  });
}

export async function deleteRole(ctx: ClinicContext, roleId: string) {
  assertCanManageRoles(ctx);
  try {
    await withTenant(ctx, async (tx) => {
      // Closed invitations are history and must not pin the role; PENDING ones still block deletion (FK).
      await tx.delete(invitations).where(and(
        eq(invitations.clinicId, ctx.clinicId), eq(invitations.roleId, roleId),
        or(isNotNull(invitations.acceptedAt), isNotNull(invitations.revokedAt), lt(invitations.expiresAt, new Date())),
      ));
      const res = await tx.delete(roles).where(and(eq(roles.id, roleId), eq(roles.clinicId, ctx.clinicId))).returning({ id: roles.id });
      if (!res.length) throw notFound("role");
      await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "role.deleted", entityType: "role", entityId: roleId });
    });
  } catch (e) {
    if (pgErrorCode(e) === PG.FK) throw new AppError("CONFLICT", "role_in_use");
    throw e;
  }
}

/** Change a member's role (never the owner's, never your own, never to a role above your rights). */
export async function setMemberRole(ctx: ClinicContext, membershipId: string, roleRef: string) {
  assertCan(ctx, "staff.invite");
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    const [m] = await tx.select({ userId: clinicMemberships.userId, roleKey: roles.key }).from(clinicMemberships)
      .innerJoin(roles, eq(roles.id, clinicMemberships.roleId))
      .where(and(eq(clinicMemberships.clinicId, ctx.clinicId), eq(clinicMemberships.id, membershipId)));
    if (!m) throw notFound("member");
    if (m.roleKey === "owner") throw new AppError("FORBIDDEN", "cannot_change_owner");
    if (m.userId === ctx.userId) throw new AppError("FORBIDDEN", "cannot_change_self");
    const role = await resolveAssignableRole(tx, ctx, roleRef);
    await tx.update(clinicMemberships).set({ roleId: role.id }).where(eq(clinicMemberships.id, membershipId));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "staff.role_changed", entityType: "membership", entityId: membershipId, metadata: { roleKey: role.key } });
  });
}
