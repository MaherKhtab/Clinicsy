# New UI (`/owner`, `/workspace`)

The new interface was built as a separate project (`Clinicsy-front`) and is now merged into this repo.
It lives next to the backend pages and does not replace them yet.

| Area | Route | Data today | Login |
|---|---|---|---|
| Platform owner console | `/owner/*` | sample data in memory (`src/features/clinics/store.ts`) | none (demo owner) |
| Clinic workspace (dashboard, appointments) | `/workspace/*` | sample data + SQLite `.data/clinic-v1.sqlite` (`src/features/clinic-app/db.ts`) | none (demo user, clinic from a cookie) |
| Backend clinic app (real) | `/app/[clinic]/*` | PostgreSQL + RLS (`src/modules/*`) | session + MFA |
| Backend platform admin (real) | `/admin` | PostgreSQL | platform admin + MFA |

**The new UI does not touch the real database yet.** In production it is hidden (404) unless
`ENABLE_DEMO_UI=1`; in `npm run dev` it is always on. In production `/owner` also requires a platform admin
with MFA, like `/admin` (`src/modules/admin/guard.ts`, also applied to its server actions through `getActor()`).

## Where things are

```
messages/<locale>.json, messages/<area>/<locale>.json   next-intl texts of the new UI (ar, de, en)
src/i18n/                     next-intl config (locale from the shared clinicsy_locale cookie)
src/app/owner/, src/app/workspace/   routes of the new UI (thin: they call src/features)
src/features/
  clinic-app/                 /workspace: contract.ts (data shape), store.ts + db.ts (sample data), booking.ts (rules)
  clinics/ billing/ overview/ platform/ owner-shell/   /owner console
src/components/ui/            UI kit of the new UI (Radix + Tailwind). src/components/ui.tsx is the backend's kit.
src/components/care-root.tsx  wrapper of both areas: next-intl provider, direction, theme marker, production gate
src/styles/care.css           theme (colours, font, dark mode), scoped to pages inside <CareRoot>
src/lib/prefs*.ts             cookies: clinicsy_locale (shared with the backend), clinicsy_theme, clinicsy_sidebar
tests/unit/                   unit tests of both (vitest)
tests/e2e-ui/                 end-to-end tests of the new UI (playwright.ui.config.ts)
```

Two translation systems exist on purpose for now: backend pages use `src/lib/i18n` (typed dictionary),
the new UI uses next-intl with `messages/`. Both read the same `clinicsy_locale` cookie
(cookie, then browser language, then German), so the language stays the same across both.

## Commands

```bash
npm run dev            # both UIs: http://localhost:3000/owner, /workspace, /app, ...
npm test               # unit + integration of both
npm run typecheck
npm run build && npm run test:e2e:ui   # new UI end-to-end (starts 5 servers on 3201-3205, needs Chrome)
npm run test:e2e       # backend journey
```

Sample-data switches (tests use them): `CLINIC_DB=:memory:`, `OVERVIEW_DEMO=empty|error`, `DEMO_ROLE=viewer`.

## Next step: connect the new UI to the backend

The contracts the UI expects are the Zod schemas in `src/features/*/contract.ts`. To go live, replace the
sample stores with reads/writes through `src/modules/*` (as the earlier `Clinicsy-try4` branch did with a
`backend.ts` bridge):

1. `/workspace`: in `clinic-app/store.ts` use the backend session (`src/modules/auth/session.ts`) and
   `getClinicContext`/`withTenant` instead of the demo user and `db.ts`; map appointments into `appointmentSchema`.
2. `/owner`: require a platform admin with MFA (like `/admin`) and read clinics/subscriptions from the DB.
3. Then remove `ENABLE_DEMO_UI`, `src/features/clinic-app/{db,demo}.ts` and `clinics/demo-state.ts`.

### Backend functions the new UI should call (`src/modules/appointments/service.ts`)

| UI action | Call | Notes |
|---|---|---|
| list / calendar | `listAppointments(ctx, { from, to, doctorId?, branchId? })` | rows include `version`; doctor scope applied |
| detail | `getAppointmentDetail(ctx, id)` | events = the log |
| new booking | `bookByStaff(ctx, { branchId, serviceId, doctorId, startsAt, patientId \| patient, source: "phone" \| "desk", requestId, patientNote })` | `patient.email` optional; same `requestId` returns the same appointment; past → `in_past` |
| move (time and/or doctor) | `rescheduleByStaff(ctx, id, newStart, { doctorId?, expectedVersion })` | locks both doctors; stale → `stale_appointment` |
| cancel | `cancelByStaff(ctx, id, { reason: "patient" \| "clinic" \| "doctor" \| "other", note?, expectedVersion })` | |
| confirm / completed / no-show | `setStatusByStaff(ctx, id, status, { expectedVersion })` | outcome before start → `too_early`; doctors: outcome only; completed ⇄ no_show: managers only |
| free times | `GET /api/app/[clinic]/slots` or `computeAvailableSlots` | |

Clinic setting `cancelNoticeHours` (0–168) limits patient cancel/move via the e-mail link.

### Data mapping between the UI contract and the backend

| UI (`clinic-app/contract.ts`) | Backend | Map |
|---|---|---|
| `source: website / phone / desk` | `public / phone / desk` (+ old `staff`) | website ⇄ public; `staff` → show as desk |
| `doctors[].hours[0]` = Monday | `weekday 0` = Sunday | `ui = (db + 6) % 7` |
| `cancel.reason` | `cancel_reason` + `cancel_note` | same five values |
| `version` | `appointments.version` | pass back as `expectedVersion` |
| `day` + `start` (local minutes) | `starts_at` (UTC) | convert with the **branch** time zone |

Still not in the backend (hide in the UI until built): temporary holds, resources/devices, patient payments,
manual notify, clinic statuses `closed` / `deleted`.

Already aligned: routes (`/workspace` does not collide with `/app/[clinic]`), language cookie,
all six subscription statuses, note length (500), plan prices and limits, strict TypeScript
(`noUncheckedIndexedAccess`).
