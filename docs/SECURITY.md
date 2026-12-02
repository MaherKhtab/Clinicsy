# Security model

## Guarantees backed by automated tests
| Guarantee | Test |
|---|---|
| Tenant A cannot read/update/delete tenant B rows, even with B's ids | `tests/integration/tenant-isolation.test.ts` |
| Writes with a foreign `clinic_id` are rejected by RLS `WITH CHECK` (SQLSTATE 42501) | same |
| No tenant context ⇒ zero rows (fail closed) | same |
| Composite FKs block references to another tenant's doctor/service/patient | same |
| Tenant role cannot change billing state, `is_platform_admin`, `clinics.status`, or audit rows | same |
| Tenant transactions cannot assume the BYPASSRLS role (P0-1) | `tests/integration/tenant-isolation.test.ts` |
| Non-members get 404 for dashboard routes and APIs | same + `tests/e2e/mvp-journey.spec.ts` |
| Exactly one of N concurrent bookings for a slot succeeds; DB `EXCLUDE` blocks overlaps | `tests/integration/booking.test.ts` |
| Manage links: random, single-appointment, revoked on cancel; forged tokens rejected | same |
| Login: no user enumeration, per-account + per-IP rate limits; reset tokens single-use and revoke sessions | `tests/integration/auth-rbac.test.ts` |
| RBAC: receptionist/doctor permissions and doctor-only-own-calendar scope | same + `tests/unit/policy-entitlements.test.ts` |
| Doctor scope follows the linked doctor, not the role name (custom roles); doctors record outcomes only | `tests/integration/frontend-alignment.test.ts` |
| Status changes lock the row and honour `version`; no outcome before the visit; no staff booking in the past | same |
| `/owner` requires a platform admin with MFA in production (`src/modules/admin/guard.ts`) | manual check in the merge report |
| Webhooks idempotent and atomic | `tests/integration/billing-website-worker.test.ts` |
| Website drafts cannot contain HTML/JS, unsafe URLs or free CSS | `tests/unit/website-sections.test.ts` |
| Shared rate limiter is atomic and stores no plaintext keys | `tests/integration/rate-limit.test.ts` |
| Unconfirmed e-mail cannot publish / invite / add domains | `tests/integration/email-verification.test.ts` |
| Retention cleanup removes expired data only | `tests/integration/maintenance.test.ts` |
| MFA: pending session grants nothing, replay & brute force blocked, recovery codes single-use | `tests/integration/mfa.test.ts`, `tests/unit/totp.test.ts` (RFC 6238 vectors) |
| Logs never contain passwords/tokens; PII masked | `tests/unit/security-primitives.test.ts` |

## Controls
* Passwords: scrypt (N=2^14, r=8, p=1), timing-equalised for unknown accounts.
* Tokens (session, verify, reset, invite, manage): 256-bit random; only HMAC-SHA256(SESSION_SECRET) stored.
* Session cookie: `HttpOnly`, `SameSite=Lax`, `Secure` in production, 30-day expiry, server-side revocation.
* CSRF: Server Actions (Next origin check); public booking API checks `Origin` and is rate-limited.
* Open redirects: `next` parameter restricted to same-site relative paths.
* CSP: per-request nonce, `script-src 'nonce-…' 'strict-dynamic'`, `frame-ancestors/object-src 'none'`, `base-uri 'self'`, restricted `form-action` (tested E2E: zero violations).
* Headers: `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, permissions policy.
* Rate limiting: shared Postgres fixed window (`rate_limit_hit`, atomic upsert); keys HMAC-hashed, table not readable by tenants.
* Outward-facing actions (publish, invite, domains, checkout) require a confirmed e-mail, re-read per request.
* MFA (TOTP, RFC 6238): secret AES-256-GCM-encrypted (HKDF from SESSION_SECRET), ±1 step drift, replay-proof (last step stored, conditional UPDATE), rate-limited, 10 single-use hashed recovery codes; password-only login yields a pending session that authorises nothing. Required for the platform-admin console; optional (recommended) for clinic staff.
* Platform admin flag lives in the DB, re-read per request; `/admin` returns 404 to others.

## Known limitations / hardening backlog
* ~~RLS-1~~ **resolved (migration 0004):** request traffic uses login `clinicsy_tenant_login`, a member of
  `clinicsy_app` only, so injected SQL cannot `SET ROLE clinicsy_platform` (tested: SQLSTATE 42501).
  Platform work uses a separate pool (`DATABASE_URL_PLATFORM`). `/api/health` fails in production if the
  tenant pool could assume the BYPASSRLS role. With a superuser login (local docker / PGlite) the roles
  are emulated via `SET LOCAL SESSION AUTHORIZATION`, which a superuser session could reset: dev/test only.
* CSP `style-src` keeps `'unsafe-inline'` for theme style attributes (scripts are nonce-only).
* E-mail delivery is at-least-once (a crash between send and commit can duplicate one e-mail).
