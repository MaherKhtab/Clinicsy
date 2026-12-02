import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { setTenantContext, withTenant, withUser } from "@/lib/db/tenant";
import {
  clinics, clinicMemberships, roles, websiteConfigs, websitePages,
} from "@/lib/db/schema";
import { AppError, pgErrorCode, PG } from "@/lib/errors";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertActive, assertCan } from "@/modules/rbac/policy";
import { audit } from "@/modules/audit/service";
import { getTemplate } from "@/modules/website/templates";
import { clinicSettingsSchema, createClinicSchema } from "./validation";

export const TRIAL_DAYS = 14;
export const ONBOARDING_STEPS = ["clinic", "branch", "service", "doctor", "website"] as const;

/**
 * Step 1 of onboarding. Atomically creates clinic + owner membership + trial subscription +
 * website draft from the chosen template.
 */
export async function createClinic(userId: string, input: unknown) {
  const data = createClinicSchema.parse(input);
  const clinicId = randomUUID();
  try {
    return await withUser(userId, async (tx) => {
      await tx.insert(clinics).values({
        id: clinicId, name: data.name, slug: data.slug, timezone: data.timezone,
        defaultLocale: data.defaultLocale, currency: data.currency, onboardingStep: 2,
      });
      await setTenantContext(tx, clinicId, userId);
      const [owner] = await tx.select({ id: roles.id }).from(roles).where(and(eq(roles.key, "owner"), isNull(roles.clinicId)));
      if (!owner) throw new Error("system roles missing: run migrations");
      await tx.insert(clinicMemberships).values({ clinicId, userId, roleId: owner.id });

      // Trial via a narrow SECURITY DEFINER function (owner-only, once): no role elevation in this tx.
      await tx.execute(sql`SELECT bootstrap_trial_subscription(${clinicId}::uuid, ${TRIAL_DAYS})`);

      const tpl = getTemplate(data.templateKey);
      await tx.insert(websiteConfigs).values({
        clinicId, templateKey: tpl.key, theme: tpl.theme,
        enabledLocales: [data.defaultLocale], defaultLocale: data.defaultLocale,
      });
      await tx.insert(websitePages).values({ clinicId, pageKey: "home", sort: 0, draftSections: tpl.sections });
      await audit(tx, { clinicId, actorUserId: userId, action: "clinic.created", entityType: "clinic", entityId: clinicId });
      return { clinicId, slug: data.slug };
    });
  } catch (e) {
    if (pgErrorCode(e) === PG.UNIQUE) throw new AppError("CONFLICT", "slug_taken");
    throw e;
  }
}

export async function advanceOnboarding(ctx: ClinicContext, completedStep: number) {
  assertCan(ctx, "settings.manage");
  return withTenant(ctx, async (tx) => {
    const next = Math.min(completedStep + 1, ONBOARDING_STEPS.length + 1);
    const done = next > ONBOARDING_STEPS.length;
    await tx.update(clinics)
      .set({
        onboardingStep: sql`GREATEST(${clinics.onboardingStep}, ${next})`,
        ...(done ? { onboardingCompletedAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(clinics.id, ctx.clinicId));
    return { next, done };
  });
}

export async function updateClinicSettings(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "settings.manage");
  assertActive(ctx);
  const data = clinicSettingsSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await tx.update(clinics).set({ ...data, updatedAt: new Date() }).where(eq(clinics.id, ctx.clinicId));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "clinic.settings_updated" });
  });
}

export async function getClinicSettings(ctx: ClinicContext) {
  return withTenant(ctx, async (tx) => {
    const [c] = await tx.select().from(clinics).where(eq(clinics.id, ctx.clinicId));
    return c!;
  });
}

export async function getClinicBySlug(slug: string) {
  const { withAnon } = await import("@/lib/db/tenant");
  return withAnon(async (tx) => {
    const [c] = await tx.select().from(clinics).where(eq(clinics.slug, slug)).limit(1);
    return c ?? null;
  });
}
