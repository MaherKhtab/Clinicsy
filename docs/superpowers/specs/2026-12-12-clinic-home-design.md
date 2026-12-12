# Clinic home page + site-lock UI — design

Date: 2026-12-12 · Size: small change (frontend only)

## Intent

The clinic home (`/app/[clinic]`) becomes a welcome page with a status bar and two action cards, in the look of
the sign-in pages (Care tokens, Readex Pro), modelled on the owner's reference (Shopify-style task cards). The
site-lock feature (owner locks the public site while editing; visitors see "closed, opening soon" and can enter a
password the owner set) is built **as UI only**; its backend is left to the backend engineer (logged in the
"UI without backend" list).

## Owner's rules (as stated)

- Not subscribed (paid; the free trial does not count) → always red "تم قفل الموقع" + "تفعيل" → plans page →
  payment page.
- Subscribed → the dot is the site's state: locked (red) or open (green "الموقع مفتوح", visible to everyone).
- While locked, visitors see "الموقع مغلق حالياً — سيفتح قريباً" and a password card; the owner sets the password
  to preview edits alone, then activates the site again.
- The password is set/edited/saved, and the site locked/activated, in a card "كلمة سر قفل أو تفعيل الموقع" on the
  website page.
- Header end side: "هل لديك أسئلة؟" + a WhatsApp button (number added later).
- Cards: 1 "أنشئ موقع عيادتك", 2 "احجز عنوان ويب لعيادتك".

## Goals

1. Home: status bar (start: dot + text + button; end: question + WhatsApp), welcome message, two cards
   (illustration, title, text, button), onboarding banner kept while setup is unfinished, `?welcome=1` notice kept.
2. Website page: the password/lock card at the top, inputs usable, save/lock buttons disabled with a clear
   "قيد التجهيز" note, a link to preview the visitor page.
3. Visitor "closed" page as a reusable component, shown only through an owner-only preview route for now.

## Non-goals / anti-goals

- No new backend: no migration, no gate on `/site`, no booking lock, no password storage. Nothing may pretend to
  save (anti-goal: owner believes the site is locked while patients still see it).
- No change to `/billing`, Stripe flow, `src/modules`, or the sidebar.

## Approaches

- **Picked: UI now, backend later** (owner's choice after hearing the trade-off).
- Rejected: full feature incl. backend (server-side gate in `/site/[slug]`, hashed password, signed per-clinic
  cookie, booking API gate) — owner postponed it to the backend engineer.
- Rejected for later: middleware gate (no DB access at the edge); owner-login preview instead of a password (not
  what the owner asked for).

## Decisions (builder's calls, stated to the owner)

- "Subscribed" = `entitlements.usable && status !== "trialing"`.
- Until the lock backend exists, a subscribed clinic's dot shows whether the site is **published** (green) or not
  (red): the closest truth available.
- "تفعيل" button shown only to members with `billing.manage`; links to `/app/{slug}/billing` (existing plan
  cards → `checkoutAction` → Stripe). For a subscribed-but-unpublished clinic the button reads "نشر الموقع" and
  links to `/website` (members with `website.edit`).
- Cards shown per permission: site card needs `website.edit` (→ `/website`), domain card needs `website.publish`
  (→ `/domains`).
- WhatsApp: one constant `WHATSAPP_NUMBER` (empty for now); when empty the button is rendered disabled.
- Illustrations: inline SVG/HTML drawings in Care colours (no image assets exist).
- Visitor page preview route: `/app/[clinic]/website/locked-preview` (inside the dashboard, owner-only by
  `website.edit`).
- Data reads stay in the page (`withTenant` + `getEntitlements` + `websiteConfigs.publishedVersionId`), as the
  website page already does.
