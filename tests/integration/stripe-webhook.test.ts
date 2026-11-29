import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withPlatform } from "@/lib/db/tenant";
import { subscriptions, webhookEvents } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { POST } from "@/app/api/stripe/webhook/route";

useTestDatabase();
const SECRET = "whsec_test_secret_for_signature_checks";
const stripe = new Stripe("sk_test_dummy");
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let C: Seed;

beforeAll(async () => {
  C = await seedDemoClinic();
  const e = env() as { STRIPE_SECRET_KEY?: string; STRIPE_WEBHOOK_SECRET?: string };
  e.STRIPE_SECRET_KEY = "sk_test_dummy";
  e.STRIPE_WEBHOOK_SECRET = SECRET;
});

function signed(payload: string, secret = SECRET) {
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": header } });
}

const event = (id: string) => JSON.stringify({
  id, object: "event", type: "checkout.session.completed", api_version: "2025-01-27",
  data: { object: { object: "checkout.session", client_reference_id: C.clinicId, customer: "cus_sig", subscription: "sub_sig", metadata: { clinicId: C.clinicId } } },
});

describe("P1-6 Stripe webhook route (real signature verification)", () => {
  it("accepts a correctly signed event and applies it exactly once", async () => {
    const body = event("evt_sig_ok");
    const r1 = await POST(signed(body));
    expect(r1.status).toBe(200);
    expect(await r1.json()).toMatchObject({ received: true, outcome: "processed" });
    const r2 = await POST(signed(body)); // Stripe retry / replay
    expect(await r2.json()).toMatchObject({ outcome: "duplicate" });
    const [sub] = await withPlatform((tx) => tx.select().from(subscriptions).where(eq(subscriptions.clinicId, C.clinicId)));
    expect(sub!.stripeCustomerId).toBe("cus_sig");
    expect(sub!.stripeSubscriptionId).toBe("sub_sig");
  });

  it("rejects a wrong secret, a missing signature and a tampered body — nothing is stored", async () => {
    expect((await POST(signed(event("evt_sig_bad"), "whsec_attacker"))).status).toBe(400);
    expect((await POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: event("evt_sig_none") }))).status).toBe(400);
    const original = event("evt_sig_tamper");
    const req = signed(original);
    const tampered = new Request(req.url, { method: "POST", headers: req.headers, body: original.replace("cus_sig", "cus_evil") });
    expect((await POST(tampered)).status).toBe(400);
    const stored = await withPlatform((tx) => tx.select({ id: webhookEvents.eventId }).from(webhookEvents));
    expect(stored.map((s) => s.id)).not.toEqual(expect.arrayContaining(["evt_sig_bad", "evt_sig_none", "evt_sig_tamper"]));
  });
});
