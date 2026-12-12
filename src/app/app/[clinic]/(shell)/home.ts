/**
 * Rules of the clinic home status bar (spec 2026-12-12-clinic-home-design.md).
 * unpaid: no paid subscription (the free trial does not count) → site locked, "activate" leads to the plans.
 * locked / open: subscribed; until the site-lock backend exists this follows whether the site is published.
 */
export type SiteStatus = "unpaid" | "locked" | "open";

export function siteStatus(ent: { usable: boolean; status: string }, published: boolean): SiteStatus {
  if (!ent.usable || ent.status === "trialing") return "unpaid";
  return published ? "open" : "locked";
}

/** WhatsApp number of the Clinicsy support line. Empty until the owner provides it (logged as UI without backend). */
export const WHATSAPP_NUMBER = "";

export function whatsappHref(number: string): string | null {
  const digits = number.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : null;
}
