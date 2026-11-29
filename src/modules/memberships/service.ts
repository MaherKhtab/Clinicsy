import { randomUUID } from "node:crypto";
import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { withAnon, withTenant, withUser } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";
import { clinicMemberships, clinics, invitations, roles, users } from "@/lib/db/schema";
import { AppError, notFound, pgErrorCode, PG } from "@/lib/errors";
import { generateToken, hashPassword, hashToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { ASSIGNABLE_ROLES } from "@/modules/rbac/permissions";
import { assertActive, assertCan, assertEmailVerified } from "@/modules/rbac/policy";
import { assertWithinLimit } from "@/modules/billing/entitlements";
import { resolveAssignableRole } from "@/modules/rbac/roles";
import { enqueueNotification } from "@/modules/notifications/queue";
import { audit } from "@/modules/audit/service";
import { passwordSchema } from "@/modules/auth/validation";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  /** system role key (admin/receptionist/doctor) or the id of a custom clinic role (P2-2) */
  roleKey: z.union([z.enum(ASSIGNABLE_ROLES as [string, ...string[]]), z.string().uuid()]),
  branchIds: z.array(z.string().uuid()).max(50).default([]),
  doctorId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || null),
  locale: z.enum(["ar", "de", "en"]).default("en"),
});

async function staffCount(tx: Parameters<Parameters<typeof withTenant>[1]>[0], clinicId: string) {
  const [{ m } = { m: 0 }] = await tx.select({ m: count() }).from(clinicMemberships)
    .where(and(eq(clinicMemberships.clinicId, clinicId), eq(clinicMemberships.status, "active")));
  const [{ i } = { i: 0 }] = await tx.select({ i: count() }).from(invitations).where(and(
    eq(invitations.clinicId, clinicId), isNull(invitations.acceptedAt), isNull(invitations.revokedAt), sql`${invitations.expiresAt} > now()`,
  ));
  return Number(m) + Number(i);
}

export async function listStaff(ctx: ClinicContext) {
  assertCan(ctx, "staff.invite");
  return withTenant(ctx, async (tx) => {
    const members = await tx.select({
      id: clinicMemberships.id, userId: users.id, fullName: users.fullName, email: users.email, roleKey: roles.key,
      status: clinicMemberships.status, doctorId: clinicMemberships.doctorId, branchIds: clinicMemberships.branchIds,
    }).from(clinicMemberships)
      .innerJoin(users, eq(users.id, clinicMemberships.userId))
      .innerJoin(roles, eq(roles.id, clinicMemberships.roleId))
      .where(eq(clinicMemberships.clinicId, ctx.clinicId));
    const pending = await tx.select({
      id: invitations.id, email: invitations.email, roleKey: roles.key, expiresAt: invitations.expiresAt,
      acceptedAt: invitations.acceptedAt, revokedAt: invitations.revokedAt,
    }).from(invitations).innerJoin(roles, eq(roles.id, invitations.roleId))
      .where(eq(invitations.clinicId, ctx.clinicId)).orderBy(desc(invitations.createdAt)).limit(50);
    return { members, invitations: pending };
  });
}

export async function inviteStaff(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "staff.invite");
  assertActive(ctx);
  assertEmailVerified(ctx);
  const data = inviteSchema.parse(input);
  if (data.roleKey === "doctor" && !data.doctorId) throw new AppError("VALIDATION", "doctor_profile_required");
  const token = generateToken();
  await withTenant(ctx, async (tx) => {
    await assertWithinLimit(tx, ctx.clinicId, "staff", await staffCount(tx, ctx.clinicId));
    const role = await resolveAssignableRole(tx, ctx, data.roleKey); // no escalation, same clinic only
    const [inv] = await tx.insert(invitations).values({
      clinicId: ctx.clinicId, email: data.email, roleId: role!.id, branchIds: data.branchIds.length ? data.branchIds : null,
      doctorId: data.doctorId, tokenHash: hashToken(token), invitedBy: ctx.userId, expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    }).returning({ id: invitations.id });
    await enqueueNotification(tx, {
      clinicId: ctx.clinicId, kind: "staff_invitation", recipientEmail: data.email, locale: data.locale,
      payload: { url: `${env().APP_URL}/invite/${token}`, clinicName: ctx.clinic.name },
      dedupeKey: `invite:${inv!.id}`,
    });
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "staff.invited", entityType: "invitation", entityId: inv!.id, metadata: { roleKey: data.roleKey } });
  });
  return { token };
}

export async function revokeInvitation(ctx: ClinicContext, invitationId: string) {
  assertCan(ctx, "staff.invite");
  await withTenant(ctx, async (tx) => {
    await tx.update(invitations).set({ revokedAt: new Date() }).where(and(eq(invitations.clinicId, ctx.clinicId), eq(invitations.id, invitationId)));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "staff.invitation_revoked", entityType: "invitation", entityId: invitationId });
  });
}

export async function setMemberStatus(ctx: ClinicContext, membershipId: string, status: "active" | "disabled") {
  assertCan(ctx, "staff.invite");
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    const [m] = await tx.select({ userId: clinicMemberships.userId, roleKey: roles.key }).from(clinicMemberships)
      .innerJoin(roles, eq(roles.id, clinicMemberships.roleId))
      .where(and(eq(clinicMemberships.clinicId, ctx.clinicId), eq(clinicMemberships.id, membershipId)));
    if (!m) throw notFound("member");
    if (m.roleKey === "owner") throw new AppError("FORBIDDEN", "cannot_change_owner");
    if (m.userId === ctx.userId) throw new AppError("FORBIDDEN", "cannot_change_self");
    if (status === "active") await assertWithinLimit(tx, ctx.clinicId, "staff", await staffCount(tx, ctx.clinicId));
    await tx.update(clinicMemberships).set({ status }).where(eq(clinicMemberships.id, membershipId));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: `staff.${status}`, entityType: "membership", entityId: membershipId });
  });
}

/** Public lookup for the invitation landing page. */
export async function getInvitation(token: string) {
  const ref = await withAnon(async (tx) => {
    const res = await tx.execute(sql`SELECT * FROM resolve_invitation_token(${hashToken(token)})`);
    return rowsOf<{ invitation_id: string; clinic_id: string }>(res)[0];
  });
  if (!ref) return null;
  return withTenant({ clinicId: ref.clinic_id }, async (tx) => {
    const [row] = await tx.select({ id: invitations.id, email: invitations.email, clinicName: clinics.name, clinicSlug: clinics.slug, roleKey: roles.key, clinicId: clinics.id })
      .from(invitations).innerJoin(clinics, eq(clinics.id, invitations.clinicId)).innerJoin(roles, eq(roles.id, invitations.roleId))
      .where(eq(invitations.id, ref.invitation_id));
    return row ?? null;
  });
}

/**
 * Accept: the signed-in user's e-mail must match the invitation. If no user is signed in, a new
 * account is created for the invited e-mail (password chosen now; e-mail counts as verified since the
 * token was delivered to it).
 */
export async function acceptInvitation(token: string, opts: { userId?: string; userEmail?: string; newAccount?: { fullName: string; password: string } }) {
  const inv = await getInvitation(token);
  if (!inv) throw new AppError("INVALID_TOKEN", "invalid_or_expired_invitation");
  let userId = opts.userId;
  if (userId) {
    if (opts.userEmail?.toLowerCase() !== inv.email.toLowerCase()) throw new AppError("FORBIDDEN", "invitation_email_mismatch");
  } else {
    const acc = z.object({ fullName: z.string().trim().min(2).max(120), password: passwordSchema }).parse(opts.newAccount);
    const existing = await withAnon(async (tx) => rowsOf<{ id: string }>(await tx.execute(sql`SELECT id FROM auth_find_user_by_email(${inv.email})`))[0]);
    if (existing) throw new AppError("CONFLICT", "account_exists_sign_in_first");
    userId = randomUUID();
    const passwordHash = await hashPassword(acc.password);
    await withUser(userId, (tx) => tx.insert(users).values({ id: userId!, email: inv.email, fullName: acc.fullName, passwordHash, emailVerifiedAt: new Date() }));
  }
  try {
    await withTenant({ clinicId: inv.clinicId, userId }, async (tx) => {
      const [full] = await tx.select().from(invitations).where(and(eq(invitations.id, inv.id), isNull(invitations.acceptedAt), isNull(invitations.revokedAt)));
      if (!full) throw new AppError("INVALID_TOKEN", "invalid_or_expired_invitation");
      await tx.insert(clinicMemberships).values({ clinicId: inv.clinicId, userId: userId!, roleId: full.roleId, branchIds: full.branchIds, doctorId: full.doctorId });
      await tx.update(invitations).set({ acceptedAt: new Date() }).where(eq(invitations.id, inv.id));
      await audit(tx, { clinicId: inv.clinicId, actorUserId: userId!, action: "staff.invitation_accepted", entityType: "invitation", entityId: inv.id });
    });
  } catch (e) {
    if (pgErrorCode(e) === PG.UNIQUE) throw new AppError("CONFLICT", "already_member");
    throw e;
  }
  return { userId: userId!, clinicSlug: inv.clinicSlug };
}
