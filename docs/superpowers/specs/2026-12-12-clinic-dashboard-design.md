# Clinic dashboard (لوحة التحكم) — design

Date: 2026-12-12 · Size: project

## Intent

Replace the "coming soon" page at `/app/[clinic]/dashboard` with the clinic's working dashboard defined in the
owner's Blueprint section 3.1, on the **real backend** (Postgres + RLS via `src/modules`). The `/workspace`
dashboard built earlier implements the same blueprint on sample data; its layout and look are the visual
reference. Daily users are owners/admins, receptionists and doctors; each sees only what their permissions allow.

## Blueprint 3.1 (owner's content, verbatim in substance)

1. **Header:** current clinic name; greeting with the user's name; period selector; "new appointment" button;
   alerts that need attention; shortcut to the public site.
2. **Today cards:** appointments today; confirmed; awaiting confirmation; cancellations; upcoming; new bookings
   from the website.
3. **Upcoming table:** each row = time, doctor, service, status, with only as much patient data as the
   receptionist needs.
4. **Calendar:** day, week and month views, filters for doctors, branches and statuses.
5. **Clinic activity:** new booking, rescheduled, cancelled, service created, site update published.
6. **Operational alerts:** doctor without working hours; service not linked to a doctor; reminder that failed;
   incomplete website settings; domain not verified.
7. **Statistics:** shown according to plan and permissions; aggregated data, no patient details unless needed.

## Goals

- All seven sections, same order and arrangement as `/workspace/dashboard`:
  header → 6 today cards → upcoming table (8/12) + "next appointment" card (4/12) → calendar (12/12) →
  activity (7/12) + alerts (5/12) → statistics (12/12). Below the container width breakpoint, one column.
- Every number and row comes from the real database; row actions call the existing real server actions.
- Role rules (below) enforced in the module functions, not only by hiding UI.
- Care look (tokens, Readex Pro, `rounded-2xl` cards, `fy-enter` entrance), RTL-correct, phone-friendly.

## Non-goals

- No schema change, no migration, no change to write logic or business rules.
- No change to `/workspace` (sample-data UI) or its components; borrow look, not code tied to its data.
- The separate Analytics page (`/analytics`) stays a placeholder.

## Anti-goals

- A doctor seeing other doctors' appointments or counts (existing `appointmentScope` rule).
- Statistics revealing patient identities (aggregates only; small groups masked).
- Any dashboard control writing to the sample SQLite database.
- A button that looks like it did something but did not.

## Approaches (picked: B)

- A. Adapt the `/workspace` dashboard components to real data — rejected: tied to the sample `Workspace` shape
  and fake roles; risks breaking `/workspace` and leaves two tangled versions.
- **B. New read-only module `src/modules/dashboard` + new dashboard components in the same layout and look** —
  picked by the owner: real end to end, `/workspace` untouched.
- C. Map real data into the sample `Workspace` shape and reuse its page — rejected as dangerous: its row actions
  write to the sample SQLite DB, so e.g. "confirm" would never reach the real backend.

## Who sees what

| Section | Shown when | Data scope |
|---|---|---|
| Header (name, greeting, period, site link) | everyone | — |
| "New appointment" button → `/app/{slug}/appointments/new` | `appointments.create` | — |
| Header alert count (links to alerts section) | `settings.manage` | — |
| Today cards, upcoming table, next card, calendar | `appointments.read` | `appointmentScope(ctx)`: doctor → own calendar; branch-limited members → their branches |
| Activity | `appointments.read` | appointment events within scope; non-appointment events (service created, site published) only with `audit.read` |
| Operational alerts | `settings.manage` | whole clinic |
| Statistics | `settings.manage` | whole clinic; breakdowns (by service, by source) only on plans `professional` / `multi_location`, otherwise summary + upgrade link to `/billing` |

Members with none of these permissions see the header and an empty-state line.

## Backend: `src/modules/dashboard/service.ts` (read-only)

All functions take `ctx: ClinicContext`, call `assertCan` for the permission in the table, run inside
`withTenant(ctx, …)` (RLS), apply `appointmentScope(ctx)` where the table says so, and compute "today" and day
buckets in `ctx.clinic.timezone`. No writes, no audit entries.
**Builder's call:** the clinic timezone is used for "today" and day buckets, while booking logic uses each
branch's timezone; they differ only for branches set to another timezone (multi-location), accepted for now.

- `getTodayCards(ctx, now = new Date())` → `{ total, confirmed, pending, cancelled, upcoming, fromWebsite }`
  - day = clinic-local today. `total` = appointments starting today, all statuses except `cancelled`;
    `confirmed` / `pending` / `cancelled` = by status (starting today); `upcoming` = starting today after `now`
    with status `pending|confirmed`; `fromWebsite` = `source = 'public'` and `created_at` today (any start date).
- `getUpcoming(ctx, range, now, limit = 7)` → `{ rows, total }` — status `pending|confirmed`, `starts_at >= now`,
  within the period: `today` = until end of today, `7d` / `30d` = until end of day +6 / +29. Row fields: id,
  startsAt, endsAt, status, version, doctorName, serviceName, branchName, source, patient first name + last
  initial (e.g. "Maria P.") and patientId (for the link). First row is the "next appointment".
- Calendar uses the existing `listAppointments(ctx, { from, to, doctorId?, branchId? })`; status filter applied
  in the page. Month view = calendar month grid of the clinic-local month.
- `getActivity(ctx, range, limit = 20)` → events newest first: `{ kind, at, actor, label, href? }` with kinds
  `booking.created | booking.rescheduled | booking.cancelled | service.created | website.published`. Booking
  events come from `appointment_events` (types `created`, `rescheduled`, `cancelled`; `status.<x>` ignored),
  joined to appointments for the scope; the actor is a user name, or "patient"/"system" from `actor_kind` when
  `actor_user_id` is null. The other two from `audit_logs` (`service.created`, `website.published`), only with
  `audit.read`. (Builder's call: no new index; the clinic-wide query is fine at current scale.)
- `getAlerts(ctx)` → list of `{ kind, count, href }`, only non-zero kinds:
  - `doctor_no_hours`: active doctors who **cannot be booked**: no `working_hours` row of their own (`doctor_id`)
    **and** no active branch of the clinic has opening hours (`working_hours` rows with `doctor_id IS
    NULL`, `kind = 'open'`). A doctor without own rows normally works the branch hours
    (`availability/engine.ts:88-89`), so that alone is not an alert. (Chosen 2026-12-12: owner said "continue" on
    the recommended option.) → `/doctors`.
  - `service_no_doctor`: active services with no `doctor_services` link → `/services`.
  - `reminder_failed`: `notification_jobs` of this clinic with status failed in the last 7 days → `/settings`
    (status value `failed`, `worker.ts:99`).
  - `website_incomplete`: no published version, or clinic has neither contact phone nor contact email →
    `/website`.
  - `domain_unverified`: `clinic_domains` with status `pending` or `failed` → `/domains`.
- `getStats(ctx, range, now)` → `{ from, to, total, completed, noShow, cancelled, perDay: { day, count, future }[],
  byService?: { name, count }[], bySource?: { id, count }[] }` — appointments starting in the period (period ends
  today for 7d/30d; `today` = today only), counts only. `byService` / `bySource` present only on the plans named
  above (from `getEntitlements(...).planKey`). `bySource` covers the four sources `public`, `staff`, `phone`,
  `desk` (`0008_frontend_alignment.sql:10`). **Builder's call:** only breakdown groups (by service / by source)
  with count 1–4 are reported as `few`; totals and per-day counts stay exact, because the same appointments are
  already visible with exact numbers in the today cards and the calendar.

Pure helpers (bucketing per clinic-local day, masking small counts, period bounds) live in
`src/modules/dashboard/compute.ts` so they are unit-testable without a database.

## Frontend

- Route `src/app/app/[clinic]/(shell)/dashboard/page.tsx` (server). URL state: `range=today|7d|30d` (default
  `today`), `view=day|week|month` (default `week`), `date=YYYY-MM-DD` (calendar anchor, default today),
  `doctor`, `branch`, `status` (calendar filters). Invalid values fall back to defaults.
- Components in `src/features/clinic-dashboard/` (new folder): header, today cards, upcoming panel, next card,
  calendar panel (+ filters), activity panel, alerts panel, stats panel. Look borrowed from
  `src/features/clinic-app/dashboard/*`.
- Upcoming row actions: "confirm" for `pending` rows via the existing `statusAction(slug, id, "confirmed")`,
  shown only to members with `appointments.update` **and not limited to one doctor** (`scopedDoctorId(ctx) ===
  null`), because `setStatusByStaff` refuses "confirmed" for doctor-only members (`appointments/service.ts:373`).
  Every row links to `/appointments/{id}` for cancel/reschedule (existing page).
  **Builder's call:** `statusAction` takes no version (`actions.ts:283-289`); keep it so (same as the appointment
  page). Its only change: also `revalidatePath` the dashboard, so the row updates after confirming — a refresh
  hint, not a change to write logic.
- Statistics charts follow the repo's `dataviz` skill guidance (read it before writing chart code): bar chart per
  day, completion gauge, ranked bars for breakdowns, masked bars for `few`.
- Texts: new keys `dash.*` in ar/de/en. Arabic wording follows the blueprint headings.
- Sections a member may not see are not rendered (no empty frames).

## Tests

- Unit (`tests/unit/clinic-dashboard.test.ts`): period bounds per range and timezone (incl. a DST day), per-day
  bucketing, small-count masking, alert-kind selection from counts.
- Integration (`tests/integration/dashboard.test.ts`, PGlite like the existing integration tests): today cards
  and stats counts on seeded appointments; doctor sees only own counts; receptionist cannot call `getAlerts` /
  `getStats` (FORBIDDEN); `fromWebsite` counts by `created_at`; alerts detect a doctor without hours and an
  unverified domain.
- E2E: existing `mvp-journey` must stay green; screenshots of the dashboard for owner and for a doctor.

## Left to the builder

- Exact query shapes, indexes are already present (`notification_jobs_clinic_idx`, appointment indexes).
- Name of the appointment event table and the failed status value (confirm in code).
- German/English wording; empty-state copy per section.
