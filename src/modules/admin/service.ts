import { desc, eq, sql } from "drizzle-orm";
import { withPlatform } from "@/lib/db/tenant";
import { clinics, plans, subscriptions, users, notificationJobs, webhookEvents } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { audit, listAudit } from "@/modules/audit/service";
import { TEMPLATES } from "@/modules/website/templates";

/** Platform-owner guard. `isPlatformAdmin` is read from the DB on every request, never from the client. */
export function assertPlatformAdmin(user: { id: string; isPlatformAdmin: boolean; mfaEnabledAt?: Date | null } | null): asserts user is { id: string; isPlatformAdmin: true } {
  if (!user?.isPlatformAdmin) throw new AppError("FORBIDDEN", "platform_admin_only");
  // P2-1: cross-tenant access requires a second factor.
  if (!user.mfaEnabledAt) throw new AppError("FORBIDDEN", "mfa_required");
}

export async function adminOverview() {
  return withPlatform(async (tx) => {
    const rows = await tx.select({
      id: clinics.id, slug: clinics.slug, name: clinics.name, status: clinics.status, createdAt: clinics.createdAt,
      onboardingCompletedAt: clinics.onboardingCompletedAt,
      planKey: plans.key, subStatus: subscriptions.status, trialEndsAt: subscriptions.trialEndsAt,
      appointments30d: sql<number>`(SELECT count(*) FROM appointments a WHERE a.clinic_id = ${clinics.id} AND a.created_at > now() - interval '30 days')`,
      members: sql<number>`(SELECT count(*) FROM clinic_memberships m WHERE m.clinic_id = ${clinics.id} AND m.status = 'active')`,
    }).from(clinics)
      .leftJoin(subscriptions, eq(subscriptions.clinicId, clinics.id))
      .leftJoin(plans, eq(plans.id, subscriptions.planId))
      .orderBy(desc(clinics.createdAt)).limit(500);
    const [stats] = await tx.select({
      users: sql<number>`(SELECT count(*) FROM users)`,
      pendingJobs: sql<number>`(SELECT count(*) FROM ${notificationJobs} WHERE status = 'pending')`,
      failedJobs: sql<number>`(SELECT count(*) FROM ${notificationJobs} WHERE status = 'failed')`,
      unprocessedWebhooks: sql<number>`(SELECT count(*) FROM ${webhookEvents} WHERE processed_at IS NULL)`,
    }).from(sql`(SELECT 1) AS one`);
    return { clinics: rows.map((r) => ({ ...r, appointments30d: Number(r.appointments30d), members: Number(r.members) })), stats, templates: TEMPLATES.map((t) => ({ key: t.key, name: t.name, sections: t.sections.length })) };
  });
}

export async function adminSetClinicStatus(adminUserId: string, clinicId: string, status: "active" | "suspended") {
  await withPlatform(async (tx) => {
    await tx.update(clinics).set({ status, updatedAt: new Date() }).where(eq(clinics.id, clinicId));
    await audit(tx, { clinicId, actorUserId: adminUserId, action: `admin.clinic_${status}` });
  });
}

export async function adminAuditLog(limit = 200) {
  return withPlatform((tx) => listAudit(tx, null, limit));
}

export async function promotePlatformAdmins(emails: string[]) {
  if (emails.length === 0) return 0;
  return withPlatform(async (tx) => {
    let n = 0;
    for (const email of emails) {
      const res = await tx.update(users).set({ isPlatformAdmin: true }).where(sql`lower(${users.email}) = ${email.toLowerCase()}`).returning({ id: users.id });
      n += res.length;
    }
    return n;
  });
}
