import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getStripe, processStripeEvent } from "@/modules/billing/service";

export const dynamic = "force-dynamic";

/**
 * Stripe webhook. The signature is verified over the RAW body before anything is parsed or stored;
 * processing is idempotent via webhook_events(provider, event_id). 5xx makes Stripe retry.
 */
export async function POST(req: Request) {
  const secret = env().STRIPE_WEBHOOK_SECRET;
  if (!secret || !env().STRIPE_SECRET_KEY) return Response.json({ error: "BILLING_NOT_CONFIGURED" }, { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "missing_signature" }, { status: 400 });
  const raw = await req.text();
  let event;
  try {
    const stripe = await getStripe();
    event = stripe.webhooks.constructEvent(raw, signature, secret);
  } catch {
    logger.warn("stripe.webhook.bad_signature");
    return Response.json({ error: "invalid_signature" }, { status: 400 });
  }
  try {
    const outcome = await processStripeEvent(event as unknown as Parameters<typeof processStripeEvent>[0]);
    return Response.json({ received: true, outcome });
  } catch (e) {
    logger.error("stripe.webhook.failed", { eventId: event.id, error: e });
    return Response.json({ error: "processing_failed" }, { status: 500 });
  }
}
