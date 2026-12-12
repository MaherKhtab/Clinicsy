# Clinic Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Blueprint 3.1 dashboard at `/app/[clinic]/dashboard` on the real backend.

**Architecture:** Read-only module `src/modules/dashboard` (pure helpers in `compute.ts`, DB reads in `service.ts`, all permission-checked and RLS-scoped); server page reads it and renders components in `src/features/clinic-dashboard`, styled like `/workspace/dashboard`.

**Tech Stack:** Next.js App Router, Drizzle + Postgres/PGlite, Tailwind v4 Care tokens, lucide-react, vitest (unit + integration), Playwright (Edge).

**Spec:** `docs/superpowers/specs/2026-12-12-clinic-dashboard-design.md`

## Global Constraints

- No migration, no write-logic change. Only allowed change to existing write code: `statusAction` also revalidates `/app/{slug}/dashboard`.
- Permissions exactly as the spec's "Who sees what" table; enforced with `assertCan` in the module.
- Doctor scope via `appointmentScope(ctx)`; confirm button only when `can(ctx,"appointments.update") && scopedDoctorId(ctx) === null`.
- "Today"/buckets in `ctx.clinic.timezone`. Sources: `public|staff|phone|desk`. Masking `few` (1–4) only in `byService`/`bySource`.
- Texts under `dash.*` in ar/de/en. No commits unless the user asks.

## Review Focus

- Doctor member: all counts/rows only their own; no confirm button; no alerts/stats sections.
- `fromWebsite` counts bookings created today with a future start date.
- Empty clinic (no appointments): every section shows an empty state, no NaN in the gauge.
- Invalid `range`/`view`/`date` query values fall back to defaults instead of throwing.
- Month view on a month starting on Sunday/ending mid-week renders full weeks; RTL order correct.

---

### Task 1: Pure helpers

**Files:** Create `src/modules/dashboard/compute.ts`; Test `tests/unit/clinic-dashboard.test.ts`

**Produces:**
- `type Range = "today" | "7d" | "30d"`; `parseRange(v: unknown): Range` (default `"today"`); `type View = "day"|"week"|"month"`; `parseView(v: unknown): View` (default `"week"`); `parseDay(v: unknown, fallback: string): string` (valid `YYYY-MM-DD` or fallback).
- `upcomingBounds(range, now, tz): { from: Date; to: Date }` — from = now; to = start of local day +1 / +7 / +30.
- `statsBounds(range, now, tz): { from: Date; to: Date; days: string[] }` — today only, or last 7/30 local days ending today (inclusive).
- `bucketPerDay(starts: Date[], days: string[], tz, today: string): { day: string; count: number; future: boolean }[]`.
- `mask(count: number): number | "few"` — 1–4 → `"few"`.
- `alertKinds(c: { doctorNoHours: number; serviceNoDoctor: number; reminderFailed: number; websiteIncomplete: boolean; domainUnverified: number })` → `{ kind, count }[]` non-zero only, in spec order.
- `calendarDays(view, anchor: string): string[]` — day: [anchor]; week: Mon–Sun containing anchor; month: full weeks (Mon-start) covering the month.

- [ ] Step 1: tests — parse fallbacks; `statsBounds("7d")` gives 7 days ending today in Europe/Berlin incl. a DST-change week (2026-03-29); `bucketPerDay` counts and `future` flag; `mask(0)=0, mask(3)="few", mask(5)=5`; `alertKinds` filters zeros and keeps order; `calendarDays("month","2026-02-10")` starts Mon 2026-01-26 and has length % 7 === 0.
- [ ] Step 2: run `npx vitest run tests/unit/clinic-dashboard.test.ts` → FAIL (module missing).
- [ ] Step 3: implement with `@/lib/time` helpers (`localDate`, `zonedToUtc`, `addDaysISO`).
- [ ] Step 4: same command → PASS.

### Task 2: Read service

**Files:** Create `src/modules/dashboard/service.ts`; Test `tests/integration/dashboard.test.ts`

**Consumes:** Task 1 helpers. **Produces:** `getTodayCards(ctx, now?)`, `getUpcoming(ctx, range, now?, limit?)`, `getActivity(ctx, range, limit?)`, `getAlerts(ctx)`, `getStats(ctx, range, now?)` with the return shapes in the spec.

- [ ] Step 1: integration tests (seed with `seedDemoClinic`, book via `bookByStaff`/`bookPublic`): today cards count by status; `fromWebsite` counts a public booking for next week; doctor context (invite with `roleKey: "doctor", doctorId: doctor2`) sees only doctor2 counts in cards and upcoming; receptionist context → `getAlerts`/`getStats` reject FORBIDDEN; alerts: fresh seed has `domain_unverified` after `addDomain`, `service_no_doctor` after creating a service with no doctors, `doctor_no_hours` only after the branch hours are cleared; stats totals and `byService` masked as `"few"`; activity lists `booking.created` and, for the owner, `website.published`.
- [ ] Step 2: run `npx vitest run tests/integration/dashboard.test.ts` → FAIL.
- [ ] Step 3: implement queries (withTenant, appointmentScope, `appointment_events`, `audit_logs`, `notification_jobs` status `failed` last 7 days, `clinic_domains` pending|failed, `websiteConfigs.publishedVersionId` + clinic contact fields, entitlements planKey for breakdowns).
- [ ] Step 4: same command → PASS.

### Task 3: Action refresh + texts

**Files:** Modify `src/app/app/[clinic]/actions.ts` (`statusAction`: add `revalidatePath(\`${base(slug)}/dashboard\`)`); Modify `src/lib/i18n/dictionaries.ts` (`dash.*`).

- [ ] Step 1: add keys for all section titles, card labels, ranges, views, filters, alert kinds, activity kinds, sources (4), stats labels, empty states, `few`, upgrade note (Arabic headings as in the blueprint: "بطاقات اليوم", "المواعيد القادمة", "التقويم", "نشاط العيادة", "التنبيهات التشغيلية", "الإحصائيات").
- [ ] Step 2: `npx tsc --noEmit` → 0; `npx vitest run tests/unit/i18n.test.ts` → PASS.

### Task 4: Dashboard UI

**Files:** Create `src/features/clinic-dashboard/{header,today-cards,upcoming,next-card,calendar,activity,alerts,stats}.tsx`; Rewrite `src/app/app/[clinic]/(shell)/dashboard/page.tsx`.

**Consumes:** Tasks 1–3.

- [ ] Step 1: load the `dataviz` skill before writing the stats charts.
- [ ] Step 2: page reads URL state with Task 1 parsers, calls only the module functions the member may call (per table), renders sections in the spec layout (`@container` grid 12 cols).
- [ ] Step 3: `npx tsc --noEmit` → 0; `npx vitest run tests/unit` → all PASS.
- [ ] Step 4: screenshots (Edge, demo owner) desktop + phone, plus a doctor member view; Expected: seven sections for owner, doctor sees cards/upcoming/calendar/activity only.
- [ ] Step 5: `PW_CHANNEL=msedge npx playwright test tests/e2e/mvp-journey.spec.ts` → 4 passed.
