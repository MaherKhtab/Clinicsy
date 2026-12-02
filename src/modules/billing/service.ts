/**
 * Platform subscriptions (clinic pays Clinicsy) via Stripe Billing. Patient→clinic payments are a
 * separate, future module and must never share these tables or keys.
 */
import { asc, desc, eq, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { withPlatform, withTenant, type Tx } from "@/lib/db/tenant";
import { clinics, invoices, plans, subscriptions, webhookEvents, type PlanKey, type SubscriptionStatus } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertCan, assertEmailVerified } from "@/modules/rbac/policy";
import { getEntitlements } from "./entitlements";
import { audit } from "@/modules/audit/service";

let stripeClient: Stripe | null = null;
export async function getStripe(): Promise<Stripe> {
  const key = env().STRIPE_SECRET_KEY;
  if (!key) throw new AppError("BILLING_NOT_CONFIGURED", "Stripe is not configured");
  if (!stripeClient) {
    const { default: StripeCtor } = await import("stripe");
    stripeClient = new StripeCtor(key);
  }
  return stripeClient;
}

export function priceIdFor(plan: PlanKey): string | undefined {
  const e = env();
  return { starter: e.STRIPE_PRICE_STARTER, professional: e.STRIPE_PRICE_PROFESSIONAL, multi_location: e.STRIPE_PRICE_MULTI_LOCATION }[plan];
}

export function planForPriceId(priceId: string | undefined | null): PlanKey | null {
  if (!priceId) return null;
  for (const k of ["starter", "professional", "multi_location"] as PlanKey[]) if (priceIdFor(k) === priceId) return k;
  return null;
}

export function isBillingConfigured() {
  return Boolean(env().STRIPE_SECRET_KEY);
}

export async function getBillingOverview(ctx: ClinicContext) {
  assertCan(ctx, "billing.manage");
  return withTenant(ctx, async (tx) => {
    const ent = await getEntitlements(tx, ctx.clinicId);
    const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.clinicId, ctx.clinicId));
    const planRows = await tx.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.sort));
    const inv = await tx.select().from(invoices).where(eq(invoices.clinicId, ctx.clinicId)).orderBy(desc(invoices.createdAt)).limit(24);
    return { entitlements: ent, subscription: sub ?? null, plans: planRows, invoices: inv, configured: isBillingConfigured() };
  });
}

export async function createCheckoutSession(ctx: ClinicContext, planKey: PlanKey, userEmail: string) {
  assertCan(ctx, "billing.manage");
  assertEmailVerified(ctx);
  const price = priceIdFor(planKey);
  if (!price) throw new AppError("BILLING_NOT_CONFIGURED", `No Stripe price for ${planKey}`);
  const stripe = await getStripe();
  const sub = await withTenant(ctx, async (tx) => (await tx.select().from(subscriptions).where(eq(subscriptions.clinicId, ctx.clinicId)))[0]);
  const base = `${env().APP_URL}/app/${ctx.clinic.slug}/billing`;
  const session = await stripe.checkout.sessions.create(
    {
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      client_reference_id: ctx.clinicId,
      ...(sub?.stripeCustomerId ? { customer: sub.stripeCustomerId } : { customer_email: userEmail }),
      subscription_data: { metadata: { clinicId: ctx.clinicId } },
      metadata: { clinicId: ctx.clinicId },
      success_url: `${base}?checkout=success`,
      cancel_url: `${base}?checkout=cancelled`,
    },
    // Idempotency for double clicks within the same minute.
    { idempotencyKey: `checkout:${ctx.clinicId}:${planKey}:${Math.floor(Date.now() / 60000)}` },
  );
  return session.url!;
}

export async function createPortalSession(ctx: ClinicContext) {
  assertCan(ctx, "billing.manage");
  const stripe = await getStripe();
  const sub = await withTenant(ctx, async (tx) => (await tx.select().from(subscriptions).where(eq(subscriptions.clinicId, ctx.clinicId)))[0]);
  if (!sub?.stripeCustomerId) throw new AppError("CONFLICT", "no_stripe_customer");
  const portal = await stripe.billingPortal.sessions.create({
    customer: sub.stripeCustomerId, return_url: `${env().APP_URL}/app/${ctx.clinic.slug}/billing`,
  });
  return portal.url;
}

// ---------------------------------------------------------------------------
// Webhooks
// ---------------------------------------------------------------------------
export interface MinimalEvent { id: string; type: string; data: { object: Record<string, unknown> } }

const STATUS_MAP: Record<string, SubscriptionStatus> = {
  trialing: "trialing", active: "active", past_due: "past_due", canceled: "canceled",
  incomplete: "incomplete", incomplete_expired: "canceled", unpaid: "unpaid", paused: "past_due",
};

const epoch = (v: unknown) => (typeof v === "number" ? new Date(v * 1000) : null);
const str = (v: unknown) => (typeof v === "string" ? v : v && typeof v === "object" && "id" in v ? String((v as { id: unknown }).id) : null);

async function clinicIdFor(tx: Tx, obj: Record<string, unknown>): Promise<string | null> {
  const meta = (obj.metadata ?? {}) as Record<string, string>;
  if (meta.clinicId) return meta.clinicId;
  if (typeof obj.client_reference_id === "string") return obj.client_reference_id;
  const subId = str(obj.subscription) ?? (obj.object === "subscription" ? str(obj.id) : null);
  if (subId) {
    const [s] = await tx.select({ clinicId: subscriptions.clinicId }).from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, subId));
    if (s) return s.clinicId;
  }
  const customer = str(obj.customer);
  if (customer) {
    const [s] = await tx.select({ clinicId: subscriptions.clinicId }).from(subscriptions).where(eq(subscriptions.stripeCustomerId, customer));
    if (s) return s.clinicId;
  }
  return null;
}

async function applySubscription(tx: Tx, clinicId: string, obj: Record<string, unknown>) {
  const items = ((obj.items as { data?: Record<string, unknown>[] } | undefined)?.data ?? []);
  const firstItem = items[0] ?? {};
  const priceId = str((firstItem.price as Record<string, unknown> | undefined)?.id);
  const planKey = planForPriceId(priceId);
  const planId = planKey ? (await tx.select({ id: plans.id }).from(plans).where(eq(plans.key, planKey)))[0]?.id : undefined;
  const status = STATUS_MAP[String(obj.status)] ?? "incomplete";
  // API versions differ: period end lives on the subscription (old) or on its items (2025+).
  const periodEnd = epoch(obj.current_period_end) ?? epoch(firstItem.current_period_end);
  await tx.update(subscriptions).set({
    status,
    stripeSubscriptionId: str(obj.id),
    stripeCustomerId: str(obj.customer),
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: Boolean(obj.cancel_at_period_end),
    trialEndsAt: epoch(obj.trial_end),
    ...(planId ? { planId } : {}),
    updatedAt: new Date(),
  }).where(eq(subscriptions.clinicId, clinicId));
}

/**
 * Idempotent, atomic processing: the webhook_events row and its effects commit together. A replay of
 * an already-processed event is a no-op; a failure rolls back everything so Stripe's retry re-runs it.
 */
export async function processStripeEvent(event: MinimalEvent): Promise<"processed" | "duplicate" | "ignored"> {
  return withPlatform(async (tx) => {
    const inserted = await tx.insert(webhookEvents)
      .values({ provider: "stripe", eventId: event.id, type: event.type, payload: event as unknown as Record<string, unknown> })
      .onConflictDoNothing({ target: [webhookEvents.provider, webhookEvents.eventId] })
      .returning({ id: webhookEvents.id });
    if (inserted.length === 0) return "duplicate";
    const rowId = inserted[0]!.id;
    const obj = event.data.object;
    let outcome: "processed" | "ignored" = "processed";
    const clinicId = await clinicIdFor(tx, obj);

    switch (event.type) {
      case "checkout.session.completed": {
        if (!clinicId) { outcome = "ignored"; break; }
        await tx.update(subscriptions).set({
          stripeCustomerId: str(obj.customer), stripeSubscriptionId: str(obj.subscription), updatedAt: new Date(),
        }).where(eq(subscriptions.clinicId, clinicId));
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        if (!clinicId) { outcome = "ignored"; break; }
        await applySubscription(tx, clinicId, event.type.endsWith("deleted") ? { ...obj, status: "canceled" } : obj);
        break;
      }
      case "invoice.paid":
      case "invoice.payment_failed":
      case "invoice.finalized": {
        if (!clinicId || typeof obj.id !== "string") { outcome = "ignored"; break; }
        const values = {
          clinicId, stripeInvoiceId: obj.id, amountCents: Number(obj.amount_due ?? obj.total ?? 0), currency: String(obj.currency ?? "eur").toUpperCase(),
          status: String(obj.status ?? "open"), hostedInvoiceUrl: typeof obj.hosted_invoice_url === "string" ? obj.hosted_invoice_url : null,
          periodStart: epoch(obj.period_start), periodEnd: epoch(obj.period_end),
        };
        await tx.insert(invoices).values(values).onConflictDoUpdate({
          target: invoices.stripeInvoiceId, set: { status: values.status, amountCents: values.amountCents, hostedInvoiceUrl: values.hostedInvoiceUrl },
        });
        if (event.type === "invoice.payment_failed") {
          await tx.update(subscriptions).set({ status: "past_due", updatedAt: new Date() }).where(eq(subscriptions.clinicId, clinicId));
        }
        break;
      }
      default:
        outcome = "ignored";
    }
    if (clinicId && outcome === "processed") {
      await audit(tx, { clinicId, actorUserId: null, action: "billing.webhook", metadata: { type: event.type, eventId: event.id } });
    }
    await tx.update(webhookEvents).set({ processedAt: new Date() }).where(eq(webhookEvents.id, rowId));
    logger.info("stripe.webhook", { eventId: event.id, type: event.type, outcome });
    return outcome;
  });
}

/** Platform admin: manual plan override (e.g. sales deals). */
export async function adminSetPlan(adminUserId: string, clinicId: string, planKey: PlanKey, status: SubscriptionStatus) {
  await withPlatform(async (tx) => {
    const [plan] = await tx.select({ id: plans.id }).from(plans).where(eq(plans.key, planKey));
    if (!plan) throw new AppError("NOT_FOUND", "plan");
    const [c] = await tx.select({ id: clinics.id }).from(clinics).where(eq(clinics.id, clinicId));
    if (!c) throw new AppError("NOT_FOUND", "clinic");
    await tx.insert(subscriptions).values({ clinicId, planId: plan.id, status })
      .onConflictDoUpdate({ target: subscriptions.clinicId, set: { planId: plan.id, status, updatedAt: sql`now()` } });
    await audit(tx, { clinicId, actorUserId: adminUserId, action: "admin.plan_changed", metadata: { planKey, status } });
  });
}

