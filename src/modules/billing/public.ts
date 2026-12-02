import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { planFeatures, plans, type PlanKey } from "@/lib/db/schema";
import { withAnon } from "@/lib/db/tenant";

export type PublicPlan = {
  key: PlanKey;
  name: string;
  priceCents: number;
  currency: string;
  interval: string;
  /** feature_key → enabled + limit (null = no limit). Same rows the entitlement guard enforces. */
  features: Record<string, { enabled: boolean; limit: number | null }>;
};

/**
 * Active plans with their entitlements, for the public pricing comparison (marketing site).
 * Reference data only (no tenant rows): read in an anonymous transaction.
 */
export async function listPublicPlans(): Promise<PublicPlan[]> {
  return withAnon(async (tx) => {
    const rows = await tx.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.sort));
    if (rows.length === 0) return [];
    const feats = await tx.select().from(planFeatures).where(inArray(planFeatures.planId, rows.map((p) => p.id)));
    return rows.map((p) => ({
      key: p.key,
      name: p.name,
      priceCents: p.priceCents,
      currency: p.currency,
      interval: p.interval,
      features: Object.fromEntries(feats.filter((f) => f.planId === p.id).map((f) => [f.featureKey, { enabled: f.enabled, limit: f.limitValue }])),
    }));
  });
}
