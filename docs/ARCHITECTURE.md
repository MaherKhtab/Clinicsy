# Architecture & decisions

## 1. Modular monolith
One deployable Next.js app. Each domain lives in `src/modules/<name>` and exposes plain async
functions that take a server-derived `ClinicContext`. Route handlers and Server Actions are thin:
parse input → `loadClinicContext(session.user, slug)` → call a module → map errors (`src/lib/action.ts`,
`src/lib/http.ts`). Modules never read cookies/headers, so they are testable without Next.

## 2. Multi-tenancy (two layers)
1. **Application:** the clinic is resolved server-side from the URL slug + session; membership, role
   and permissions are loaded from the DB on every request (`modules/rbac/context.ts`). Nothing about
   clinic id or role is accepted from the browser. Record-level scope: branch lists and the doctor's own calendar.
2. **Database (RLS):** every unit of work runs in `withTenant/withUser/withAnon/withPlatform`
   (`src/lib/db/tenant.ts`): a transaction that `SET LOCAL ROLE clinicsy_app` (no BYPASSRLS) and pins
   `app.current_tenant_id` / `app.current_user_id` with `set_config(..., true)`. Policies use
   `USING` + `WITH CHECK (clinic_id = app_current_tenant())`, `FORCE ROW LEVEL SECURITY` is on, missing
   context fails closed. Composite FKs `(clinic_id, x_id)` stop cross-tenant references (FK checks bypass RLS).
   Pre-tenant lookups (session, manage token, invitation, custom host) go through narrow
   `SECURITY DEFINER` functions that return only routing keys.
   Column-level grants stop tenants writing `subscriptions`, `users.is_platform_admin`, `clinics.status`.

## 3. Booking engine
* Pure slot engine (`modules/availability/engine.ts`): UTC epoch arithmetic; weekly rules are local
  wall-clock times converted with the **branch timezone** (`date-fns-tz`) → DST-safe.
  `available = (branch ∩ doctor) − breaks − closures + extra openings − (appointments ⊕ buffer)`.
* Write path (`modules/appointments/service.ts`): one transaction → `pg_advisory_xact_lock(clinic:doctor)`
  → recompute availability **inside** the transaction → insert. Final guard:
  `EXCLUDE USING gist (clinic_id =, doctor_id =, tstzrange(starts_at, blocked_until) &&) WHERE active`.
* `blocked_until = ends_at + buffer`; reschedule keeps duration/buffer; status machine is explicit.
* Patient self-service via 256-bit link tokens (HMAC-hashed at rest, expire 24h after the visit,
  revoked on cancel). Each e-mail gets a fresh token, so raw tokens are never stored.

## 4. Website builder
Sections are a Zod discriminated union of typed, localized **plain-text** fields; no HTML/JS/CSS field
exists, URLs are `https:`/`mailto:`/`tel:` only, themes are fixed presets. Draft (`website_configs` +
`website_pages.draft_sections`) is separate from immutable published snapshots (`website_versions`);
publish = validate + freeze + repoint; restore = repoint + copy to draft. Public routing: middleware
rewrites `<slug>.ROOT_DOMAIN` → `/site/<slug>` and custom hosts → `/d/<host>` (only verified domains,
TXT-record ownership proof).

## 5. Billing
Platform subscriptions only (clinic → Clinicsy) via Stripe Checkout/Portal. Webhooks: signature
verified on the raw body; `webhook_events(provider, event_id)` insert + effects in **one** transaction
(replays are no-ops, failures roll back so Stripe retries). A single plan guard
(`billing/entitlements.ts → assertWithinLimit`) is called inside the same transaction as the write it
protects (branches, doctors, staff, domains, website languages). New clinics get a 14-day Professional trial.
Patient→clinic payments are deliberately out of scope and must not share these tables or keys.

## 6. Notifications
Transactional outbox (`notification_jobs`, unique `dedupe_key`) written with the business change.
Worker (`npm run worker` or `POST /api/cron/notifications`) claims with `FOR UPDATE SKIP LOCKED`,
re-validates at send time (cancelled / rescheduled / plan without reminders → `skipped`), retries
with exponential backoff, `failed` after `max_attempts`. Delivery is at-least-once.

## 7. Privacy (GDPR readiness)
Patients hold administrative data only (identity, contact, language, consents, 500-char admin note) —
no diagnoses/prescriptions. Booking requires explicit consent. Export (Art. 15/20) and irreversible
anonymisation (Art. 17) exist. Logger redacts secrets and masks PII; audit metadata is redacted too.

## 8. Assumptions taken
* The database MUST be UTF8 (`runMigrations` refuses others). Found on real Postgres: a cluster initialised with the Windows Arabic locale defaults to WIN1256, which cannot store the content.
* Rate limiting uses a Postgres table (one upsert per hit); move to Redis only if it becomes a hotspot.
* Overnight opening hours (crossing midnight) are not modelled.
* Service names are single-language; website copy is fully localized.
* Unconfirmed owners can set up the clinic, but publishing, inviting, domains and checkout need a confirmed e-mail.
* `next dev` + PGlite is single-process; production uses real Postgres.
