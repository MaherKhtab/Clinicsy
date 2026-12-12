# Clinic appointments (إدارة المواعيد) — design

Date: 2026-12-12 · Size: project

## Intent

Rebuild the appointments section of the real clinic app, `/app/[clinic]/appointments`, with the same frontend as
the sample-data `/workspace/appointments`: same pages, layout, look and interactions, on the **real backend**
(Postgres + RLS via `src/modules`). Today the real pages are plain day/week lists in the old look. The owner wants
the polished workspace experience for daily users (owner/admin, receptionist, doctor), each within their
permissions, as already done for the dashboard (spec `2026-12-12-clinic-dashboard-design.md`).

## Decisions taken with the owner

- **Approach A (picked):** new components in `src/features/clinic-appointments/`, copying the look of
  `src/features/clinic-app/appointments/*`, fed by `src/modules`. `/workspace` untouched.
  - Rejected B (make the workspace components accept real data): they are tied to the sample `Workspace` shape,
    fake roles and next-intl messages; risks breaking `/workspace` and tangling two versions.
  - Rejected C (map real data into the `Workspace` shape and reuse its pages): its actions write to the sample
    SQLite DB, so e.g. "cancel" would never reach the real backend.
- **Parts with no backend stay visible in place, disabled, labelled "قيد التجهيز"**, and are added to the
  backend-less list for the backend engineer's report.

## Pages (all four, same as workspace)

Route base `/app/[clinic]/appointments`.

1. **List** `/appointments` — header (title, timezone note, "التقويم" and "موعد جديد" buttons); search box; period
   tabs `today | tomorrow | week | month | past | all`; custom from/to dates; doctor / service / branch selects
   (shown only when there is more than one); card with status tabs and their counts, "N found", reset filters,
   export button; table (time + day, patient, service + minutes, doctor + branch, status badge, "details" link;
   whole row clickable); pager, 15 rows per page; cards below 46rem container width.
2. **Calendar** `/appointments/calendar` — header with "القائمة" and "موعد جديد"; the calendar panel already built for
   the dashboard (`src/features/clinic-dashboard/calendar.tsx`, day/week/month + filters), with its links pointing
   to this page instead of the dashboard.
3. **New** `/appointments/new` — branch → service → doctor (or any doctor) → date → slot picker; patient: search
   existing patients (name/email/phone) or enter a new one (name, email optional, phone); booking channel
   (staff / phone / desk); note; submit. After success go to the detail page with a "created" notice.
4. **Detail** `/appointments/[id]` — breadcrumbs; title + status badge; panels in the workspace order: status track
   (five statuses, current highlighted, allowed next ones marked), facts (patient, phone/email, date and time,
   timezone, service + minutes, doctor, branch, channel, note), history log, actions (status buttons, cancel with
   reason + note, reschedule with date/slot and optional other doctor), notice/messages, cancellation box (when
   cancelled), payment.

## Real vs "قيد التجهيز"

Real (existing backend):
- List data: `listAppointments(ctx, { from, to, doctorId?, branchId? })`, period/filters/status counts/paging
  computed in the page; search via `searchAppointments(ctx, q)` (name, email, phone).
- Create: `bookByStaff` (supports `source` staff|phone|desk and `requestId`) through `staffBookAction`, which must be
  fixed to pass both (see builder-check answer 1); slots from `/api/app/[clinic]/slots`; patients from `listPatients(ctx, q)`.
- Status: `setStatusByStaff` (confirmed / completed / no_show) via `statusAction`.
- Cancel: `cancelByStaff(ctx, id, { reason: patient|clinic|doctor|other, note })` — the current
  `cancelAppointmentAction` passes only a string; it must pass the reason and note.
- Reschedule: `rescheduleByStaff(ctx, id, start, { doctorId })` — the current action ignores the doctor; it must
  pass it.
- History: `getAppointmentDetail(...).events` (`created`, `rescheduled`, `cancelled`, `status.<x>`, actor kind/user).
- Allowed next statuses: `canTransition` rules (pending→confirmed|cancelled, confirmed→completed|no_show,
  completed⇄no_show for managers only; outcomes only once the visit has started).

Shown disabled with "قيد التجهيز" (no backend):
- Export CSV button on the list (and its popover).
- Booking hold ("hold until") option in the new form and the "hold until" line in rows.
- Appointment reference number (workspace `ref`): not shown; search by reference not offered. (Nothing to disable —
  the field does not exist; the list shows the date instead.)
- Manual notice on the detail page (send reminder / confirmation) and the sent-messages list.
- Payment panel (amount, paid/refund).
- Cancel/move policy blocks (workspace "can't cancel less than N hours before"): not shown; no policy exists.

## Who sees what

| Element | Shown when |
|---|---|
| Section at all | `appointments.read` (others get the existing "no permission" state) |
| "موعد جديد", new page | `appointments.create` |
| Confirm | `appointments.update` and not doctor-only (`scopedDoctorId(ctx) === null`) |
| Completed / no-show | `appointments.update` (doctor-only members included — the backend allows it) |
| Cancel, reschedule | `appointments.cancel` / `appointments.update` and not doctor-only |
| Patient full name, phone, email | `patients.read`; otherwise first name + last initial (as in the dashboard) |
| Doctor filter | not doctor-only |

Data scope everywhere is `appointmentScope(ctx)` (already applied by the module functions). Buttons the backend
would refuse are not rendered; the backend still enforces every rule.

## Constraints

- No schema change, no migration. Allowed backend edits: three action fixes (booking source/requestId, cancel
  reason/note, reschedule doctor), a search-cookie action, and `revalidatePath` of the new pages.
- Care look (tokens, Readex Pro, `rounded-[20px]` cards, `fy-enter`), RTL-correct, phone-friendly; i18n keys in
  ar/de/en (`src/lib/i18n/dictionaries.ts`, parity test).
- Times shown in the clinic timezone (as the dashboard); slot picker uses the branch timezone (as today).
- Anti-goals: a button that looks like it worked but did not; a doctor seeing other doctors' appointments; patient
  names put in the URL by the search box (workspace keeps the search out of the URL — keep that).

## Tests

- Unit: list query parsing and period ranges (today/tomorrow/week/month/past/all, custom from/to), status counts
  and paging, "allowed next statuses" per role.
- Integration: cancel action stores reason + note; reschedule to another doctor; receptionist vs doctor rights on
  the detail actions.
- E2E: existing `mvp-journey` stays green (it books, confirms and cancels through these pages — selectors may need
  updating); screenshots owner desktop + phone and doctor view.

## Builder-check answers (calls made by the designer, 2026-12-12)

1. **`staffBookAction` is a third allowed action fix:** it must pass `source` and `requestId` to `bookByStaff`
   (today it passes neither, so the channel would be stored as "staff" and a double submit would book twice).
   Otherwise the channel selector would look like it worked without saving — an anti-goal. Integration test for it.
2. **Search:** a search replaces the period view. It is global (all dates, newest first, `searchAppointments`, max
   50 rows, matching name/email/phone), and status tabs, doctor/service/branch filters and paging apply to those
   results. The header says "results for …" and offers to clear. The search text is kept out of the URL: a server
   action stores it in a short-lived httpOnly cookie scoped to the clinic path (same idea as workspace `setSearch`),
   then refreshes. Rows from search have no end time/source, so the minutes line is omitted for them.
3. **E2E:** the `mvp-journey` appointment steps may be rewritten to the new page (period tabs, calendar page, search
   box). The old `?date`, `?view`, `?q` URL parameters are dropped; `?q` must not come back (patient name in URL).
4. **Bounds for "past" and "all":** no module change. "past" = the last 12 months up to yesterday, "all" = 12 months
   back to 12 months ahead; both labelled with their range in the found line. Paging and counts are computed over
   that loaded set.
5. **Booking without `patients.read`:** only the "new patient" fields are shown (no existing-patient search); the
   backend matches on email as today.
6. **Cancel button:** follows `cancelByStaff`, so it shows for `pending` and `confirmed` (not `canTransition`, which
   lists cancel only from pending). The status track marks "cancelled" as possible next for both.

## Left to the builder

- Exact component split inside `src/features/clinic-appointments/`.
- German/English wording; empty states.
- Whether the old plain pages are replaced in place (yes, same routes) — the old `[id]` and `new` pages are rewritten.
