# Clinicsy

Multi-tenant SaaS for clinics: section-based websites (ar/de/en, RTL/LTR), online booking with
atomic double-booking protection, clinic operations (branches, doctors, services, hours, patients,
staff roles), platform subscriptions (Stripe) and e-mail notifications.

**Stack:** Next.js 15 (App Router, Server Actions) · TypeScript (strict) · Tailwind v4 · Zod 4 ·
Drizzle ORM · PostgreSQL 16+ (RLS) / PGlite for tests · Vitest · Playwright.

## Quick start

```bash
npm install
cp .env.example .env.local          # adjust values

# Option A — real Postgres
docker compose up -d db
npm run db:migrate
# Option B — no Docker: set DATABASE_URL=pglite://./.data/dev (single process)

PLATFORM_ADMIN_EMAILS=you@example.com SEED_DEMO=1 npm run db:seed   # optional demo clinic
npm run dev                          # http://localhost:3000
npm run worker                       # e-mail worker (or POST /api/cron/notifications)
```

Demo (with `SEED_DEMO=1`): sign in as `demo@clinicsy.test` / `Demo-Password-1`, public site at `/site/demo`.

## Tests

| Command | What |
|---|---|
| `npm test` | Vitest unit + integration (runs against an in-memory Postgres with all migrations, RLS on) |
| `npm run test:e2e` | Playwright: full MVP journey on `next dev` + embedded DB (uses local Chrome; `PW_CHANNEL=""` for bundled Chromium) |
| `TEST_DATABASE_URL=postgres://…/postgres npx vitest run tests/integration` | same integration suite on a real PostgreSQL (template DB migrated once, cloned per file) |
| `npx tsx --conditions=react-server scripts/verify-db-roles.ts` | production check: tenant login cannot assume the RLS-bypass role (run with the real login URLs) |
| `npm run typecheck` | `tsc --noEmit` |

## Layout

```
db/migrations/        SQL source of truth: schema, RLS policies, roles, reference data
src/lib/db/           driver (pg | pglite), Drizzle schema mirror, tenant-context helpers
src/modules/<name>/   service (business rules) · validation (Zod) · policy (RBAC)
  auth, rbac, memberships, clinics, branches, doctors, services, availability, appointments,
  patients, website, domains, billing, notifications, audit, admin
src/app/              routes: (auth), onboarding, app/[clinic]/*, admin, site/[slug], d/[host], manage/[token], api/*
tests/unit|integration|e2e
docs/ARCHITECTURE.md, docs/SECURITY.md
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for design decisions and [docs/SECURITY.md](docs/SECURITY.md)
for the threat model, guarantees and known limitations.
