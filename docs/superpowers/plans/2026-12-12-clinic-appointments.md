# Clinic Appointments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the plain `/app/[clinic]/appointments` pages with the workspace look (list, calendar, new, detail) on the real backend.

**Architecture:** Pure list/role helpers in `src/features/clinic-appointments/query.ts` (unit-tested); thin form-parsing helpers for the three server-action fixes in `src/app/app/[clinic]/appointment-input.ts` (unit-tested); server-component pages calling `src/modules/appointments` and `src/modules/patients`; client islands only for search, filters, slot picking and detail actions. Look copied from `src/features/clinic-app/appointments/*`, never imported from it.

**Tech Stack:** Next.js 15 App Router, React 19, Drizzle/PGlite, Tailwind v4 Care tokens, vitest, Playwright (Edge).

**Spec:** `docs/superpowers/specs/2026-12-12-clinic-appointments-design.md`

## Global Constraints

- No schema change, no migration. Backend edits limited to: `staffBookAction` (pass `source`, `requestId`), `cancelAppointmentAction` (pass `{ reason, note }`), `rescheduleAppointmentAction` (pass `doctorId`), a new search-cookie action, `revalidatePath` of the new pages.
- Parts with no backend are visible, disabled, labelled "قيد التجهيز" (`ap.soon`): export CSV, booking hold, manual notice + messages, payment.
- Search text never in the URL; stored in httpOnly cookie `clinicsy_ap_search`, path `/app/{slug}/appointments`, max-age 1800 s, max 80 chars.
- Periods: `today | tomorrow | week (0..+6) | month (0..+29) | past (−365..−1) | all (−365..+365)`; custom from/to overrides; 15 rows per page.
- Search: `searchAppointments(ctx, q, 50)`, all dates, then status/doctor/service/branch filters and paging apply.
- Roles: confirm/cancel/reschedule hidden for doctor-only members (`scopedDoctorId(ctx) !== null`); cancel for `pending` and `confirmed`; completed/no_show only after start; completed⇄no_show only for managers (`canTransition(from,to,manager)`).
- Patient full name/phone/email only with `patients.read`, else `shortName` (from `@/modules/dashboard/service`).
- Times in the clinic timezone; texts in ar/de/en with key parity; Care look, RTL, phone layout below 46rem container.
- `/workspace` untouched.

## Review Focus

1. A doctor-only member on a detail page sees no confirm/cancel/reschedule button and the backend refusal path is never the first feedback.
2. A double click on "book" creates one appointment (`requestId` reused per form render).
3. Search "Müller" while period "today" is selected shows results from other days, and clearing search restores the period view.
4. Custom from > to, or invalid dates in the URL fall back to the period (no crash, no empty-by-error).
5. Cancelling a confirmed appointment stores reason + note and the row shows "Cancelled" after redirect.

Each line is pinned by a test in the owning task (Tasks 1, 2, 1, 1, 2).

---

### Task 1: List and role helpers

**Files:** Create `src/features/clinic-appointments/query.ts`; Test `tests/unit/clinic-appointments.test.ts`.

**Interfaces — Produces:**
- `PERIODS = ["today","tomorrow","week","month","past","all"] as const`, `type Period`
- `type ApQuery = { period: Period; from: string; to: string; doctor: string; service: string; branch: string; status: "" | ApptStatus; page: number }`
- `parseApQuery(sp: Record<string, string | string[] | undefined>): ApQuery` (invalid → defaults; from > to → both cleared)
- `dayRange(q: ApQuery, today: string): [from: string, to: string]` (inclusive local days)
- `apHref(base: string, q: ApQuery, change?: Partial<ApQuery>): string` (uses `buildHref`, default period `today`)
- `type ApRow = { id; startsAt: Date; endsAt: Date | null; status; doctorId; doctorName; serviceName; branchName; patientName; patientId?; serviceId?; branchId? }`
- `filterRows(rows: ApRow[], q: ApQuery): { rows: ApRow[]; counts: Record<ApptStatus, number>; all: number }` (counts before the status filter, after doctor/service/branch)
- `allowedActions(a: { status; startsAt: Date }, who: { update: boolean; cancel: boolean; doctorOnly: boolean; manager: boolean }, now: Date): { confirm: boolean; complete: boolean; noShow: boolean; cancel: boolean; reschedule: boolean }`

- [ ] **Step 1: failing tests** — `parseApQuery({ period: "year" })` → period `today`; `parseApQuery({ from: "2026-12-20", to: "2026-12-10" })` → `from: "", to: ""`; `dayRange` for `today/tomorrow/week/month/past/all` with today `2026-12-12` → `["2026-12-12","2026-12-12"]`, `["2026-12-13","2026-12-13"]`, `["2026-12-12","2026-12-18"]`, `["2026-12-12","2027-01-10"]`, `["2025-12-12","2026-12-11"]`, `["2025-12-12","2027-12-12"]`; custom `{from:"2026-12-01",to:""}` → `["2026-12-01","2027-12-12"]`; `filterRows` counts ignore the status filter but honour the doctor filter; `allowedActions` for doctorOnly pending future → all false; confirmed future for receptionist → `{confirm:false, complete:false, noShow:false, cancel:true, reschedule:true}`; confirmed past for doctorOnly → `complete:true, noShow:true, cancel:false`; completed past manager → `noShow:true`, non-manager → `noShow:false`.
- [ ] **Step 2:** `npx vitest run tests/unit/clinic-appointments.test.ts` → FAIL (module missing).
- [ ] **Step 3:** implement in `query.ts` (use `addDaysISO`, `DATE_RE`, `canTransition` is server-only — re-state the transition table locally as `NEXT` mirroring `STATUS_TRANSITIONS`, cancel allowed from pending|confirmed).
- [ ] **Step 4:** same command → PASS.

### Task 2: Action fixes and search cookie

**Files:** Create `src/app/app/[clinic]/appointment-input.ts`; Modify `src/app/app/[clinic]/actions.ts` (`staffBookAction`, `cancelAppointmentAction`, `rescheduleAppointmentAction`, new `apSearchAction`); Test `tests/unit/appointment-input.test.ts`, `tests/integration/appointments-actions.test.ts`.

**Interfaces — Produces:**
- `bookingFromForm(o: Record<string, unknown>): { source: "staff"|"phone"|"desk"; requestId?: string }` (unknown source → `staff`; non-uuid requestId dropped)
- `cancelFromForm(fd: FormData): { reason: "patient"|"clinic"|"doctor"|"other"; note: string | null }` (missing reason → `other`)
- `rescheduleFromForm(fd: FormData): { start: Date; doctorId?: string }` (slot `"<iso>|<doctorId>"`; throws `AppError("VALIDATION","slot_required")` when empty)
- `apSearchAction(slug: string, text: string): Promise<void>` — sets/clears cookie per Global Constraints; `readApSearch(slug): Promise<string>` in the same module family (server-only helper in `src/app/app/[clinic]/(shell)/appointments/search.ts`).

- [ ] **Step 1: failing unit tests** for the three parsers with those exact outputs.
- [ ] **Step 2: failing integration tests** (PGlite, `seedDemoClinic`): `cancelByStaff(ctx, id, cancelFromForm(fd{reason:"doctor",note:"Krank"}))` stores `cancel_reason="doctor"`, `cancel_note="Krank"`; `bookByStaff` twice with the same `requestId` returns one id; `rescheduleByStaff(ctx, id, start, { doctorId: doctor2 })` moves doctor; cancelling a **confirmed** appointment succeeds.
- [ ] **Step 3:** run → unit FAIL; integration may pass for module behaviour (document in ledger) — the RED proof is the unit parsers.
- [ ] **Step 4:** implement parsers; wire them into the three actions; add `revalidatePath` for `${base}/appointments` and `${base}/appointments/calendar`.
- [ ] **Step 5:** `npx vitest run tests/unit/appointment-input.test.ts` and `npx vitest run tests/integration/appointments-actions.test.ts` → PASS; `npx tsc --noEmit` → 0.

### Task 3: Texts

**Files:** Modify `src/lib/i18n/dictionaries.ts` (keys `ap.*`, en/de/ar).

- [ ] Add keys for: titles (list, calendar, new, detail), period tabs + from/to/pick, filters + any + reset, search label/submit/clear/on, found `{n}`, range note `{from}–{to}`, columns, today, minutes `{n}`, details, empty (none/filtered), channel labels (`staff/phone/desk/public`), form labels (patient search, existing, new, channel, note, book, hold), detail panels (state, facts, log, actions, notice, messages, cancel box, payment), log entries per event type, action buttons + cancel reasons (`patient/clinic/doctor/other`) + note, reschedule (date, other doctor, save), done notices, `ap.soon` = "قيد التجهيز" / "In Vorbereitung" / "Coming soon".
- [ ] `npx vitest run tests/unit/i18n.test.ts` → PASS.

### Task 4: List page

**Files:** Create `src/features/clinic-appointments/{list-table,list-tools,status-badge}.tsx`; Rewrite `src/app/app/[clinic]/(shell)/appointments/page.tsx`.

**Consumes:** Task 1 helpers, Task 2 `apSearchAction`/`readApSearch`, `StatusBadge` from `src/features/clinic-dashboard/status.tsx`.

- [ ] Page: guard `appointments.read`; search present → `searchAppointments(ctx, q, 50)` else `listAppointments` over `dayRange`; map to `ApRow`; `filterRows`; `paginate(rows, q.page, 15)`; layout per spec §Pages 1 (header buttons calendar/new, `SearchBox` client island calling `apSearchAction` then `router.refresh()`, period tabs, from/to + selects (`Filters` client island with `router.replace(apHref(...))`), status tabs with counts, found line + range note, reset, disabled export button with `ap.soon`, table/cards, `Pager`). Test ids: `ap-list`, `ap-search`, `ap-found`.
- [ ] `npx tsc --noEmit` → 0.

### Task 5: Calendar page

**Files:** Modify `src/features/clinic-dashboard/{calendar,format}.tsx|ts` (add `path` param: `dashHref(base, q, patch, hash, path = "/dashboard")`; `CalendarPanel` gets `path?: string`); Create `src/app/app/[clinic]/(shell)/appointments/calendar/page.tsx`.

- [ ] Page reuses the dashboard's calendar data loading (doctors/branches/`listAppointments` over `calendarDays`) with `path="/appointments/calendar"`; header with list/new buttons. Test id `ap-calendar`.
- [ ] Dashboard unchanged in behaviour: `npx vitest run tests/unit` → PASS; tsc 0.

### Task 6: New appointment page

**Files:** Create `src/features/clinic-appointments/new-form.tsx` (client); Rewrite `src/app/app/[clinic]/(shell)/appointments/new/page.tsx`.

- [ ] Guard `appointments.create`; branch/service/doctor selects + existing `SlotPicker` (`src/components/slot-picker.tsx`, endpoint `/api/app/${slug}/slots`); patient: if `patients.read`, search box (≥2 chars, server action wrapping `listPatients(ctx, q)` returning id/name/email/phone, max 8) or new patient fields; channel radio staff/phone/desk; note; hidden `requestId` = `crypto.randomUUID()` per render; disabled hold select with `ap.soon`; submit via `ActionForm(staffBookAction)`; on success redirect (existing action behaviour) to detail with `?created=1`.
- [ ] tsc 0.

### Task 7: Detail page

**Files:** Create `src/features/clinic-appointments/{detail-actions,status-track,history}.tsx`; Rewrite `src/app/app/[clinic]/(shell)/appointments/[id]/page.tsx`.

- [ ] `getAppointmentDetail`; buttons from Task 1 `allowedActions`; status buttons via `statusAction`; cancel form (reason radio + note) via `cancelAppointmentAction`; reschedule (date + `SlotPicker` + optional doctor select of doctors offering the service in the branch) via `rescheduleAppointmentAction`; history from `events` (types `created`, `rescheduled`, `cancelled`, `status.<x>`, actor user name or patient/system); cancellation box when cancelled; disabled notice + payment panels with `ap.soon`; `?created=1` notice. Test ids: `ap-detail`, `ap-status`.
- [ ] tsc 0; `npx vitest run tests/unit` → PASS.

### Task 8: E2E, screenshots, records

**Files:** Modify `tests/e2e/mvp-journey.spec.ts:121-139`.

- [ ] Replace the old `?date`/`?view`/`?q` steps: open `/app/${slug}/appointments?period=week` → `ap-list` contains "Maria Patientin"; open `/appointments/calendar?view=week&date=<nextMonday>` → `ap-calendar` contains "Maria"; search box "Patientin" → `ap-found` and list contain it; after patient cancel, list with `?period=week&status=cancelled` contains "Maria".
- [ ] `PW_CHANNEL=msedge npx playwright test tests/e2e/mvp-journey.spec.ts` → 4 passed.
- [ ] Screenshots (Edge, demo owner) list/calendar/new/detail desktop + phone; doctor view needs a doctor account — screenshot only if one exists, never force-stop the dev server.
- [ ] Update memory `frontend-without-backend-list.md` with the `ap.soon` parts.
