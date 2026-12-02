import { eq } from "drizzle-orm";
import type { Tx } from "@/lib/db/tenant";
import { planFeatures, plans, subscriptions, type PlanKey, type SubscriptionStatus } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";

export type FeatureKey = "branches" | "doctors" | "staff" | "website_locales" | "custom_domain" | "email_reminders";

export interface Entitlements {
  planKey: PlanKey;
  planName: string;
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  usable: boolean;
  features: Partial<Record<FeatureKey, { enabled: boolean; limit: number | null }>>;
}

const GRACE_STATUSES: SubscriptionStatus[] = ["active", "past_due"];

export function isSubscriptionUsable(status: SubscriptionStatus, trialEndsAt: Date | null, now = new Date()): boolean {
  if (GRACE_STATUSES.includes(status)) return true;
  if (status === "trialing") return !trialEndsAt || trialEndsAt > now;
  return false;
}

/**
 * Single Usage/Plan guard. Pure so it is trivially unit-testable; callers pass the CURRENT usage
 * count, measured inside the same transaction as the write it protects.
 */
export function checkLimit(ent: Entitlements, feature: FeatureKey, currentCount: number):
  { ok: true } | { ok: false; reason: "subscription_inactive" | "feature_disabled" | "limit_reached"; limit?: number } {
  if (!ent.usable) return { ok: false, reason: "subscription_inactive" };
  const f = ent.features[feature];
  if (!f || !f.enabled) return { ok: false, reason: "feature_disabled" };
  if (f.limit !== null && currentCount >= f.limit) return { ok: false, reason: "limit_reached", limit: f.limit };
  return { ok: true };
}

export async function getEntitlements(tx: Tx, clinicId: string): Promise<Entitlements> {
  const [sub] = await tx
    .select({ status: subscriptions.status, trialEndsAt: subscriptions.trialEndsAt, planId: plans.id, planKey: plans.key, planName: plans.name })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.id, subscriptions.planId))
    .where(eq(subscriptions.clinicId, clinicId))
    .limit(1);
  if (!sub) {
    return { planKey: "starter", planName: "Starter", status: "canceled", trialEndsAt: null, usable: false, features: {} };
  }
  const rows = await tx.select().from(planFeatures).where(eq(planFeatures.planId, sub.planId));
  const features: Entitlements["features"] = {};
  for (const r of rows) features[r.featureKey as FeatureKey] = { enabled: r.enabled, limit: r.limitValue };
  return {
    planKey: sub.planKey,
    planName: sub.planName,
    status: sub.status,
    trialEndsAt: sub.trialEndsAt,
    usable: isSubscriptionUsable(sub.status, sub.trialEndsAt),
    features,
  };
}

export async function assertWithinLimit(tx: Tx, clinicId: string, feature: FeatureKey, currentCount: number) {
  const ent = await getEntitlements(tx, clinicId);
  const res = checkLimit(ent, feature, currentCount);
  if (!res.ok) {
    throw new AppError("PLAN_LIMIT", `Plan limit: ${feature} (${res.reason})`, {
      feature, reason: res.reason, limit: res.limit ?? null, plan: ent.planKey,
    });
  }
}
