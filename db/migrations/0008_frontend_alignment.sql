-- 0008: backend rules agreed for the merge with the new UI (see docs/reports/Clinicsy-Integration-Report.pdf, §4, §6, §8).

-- 1) Patient identity: family members may share one e-mail. The e-mail alone no longer identifies a patient,
--    so it stops being unique per clinic (bookings match e-mail + name, see findOrCreatePatient).
DROP INDEX IF EXISTS patients_clinic_email_uq;
CREATE INDEX IF NOT EXISTS patients_clinic_email_idx ON patients (clinic_id, lower(email)) WHERE email IS NOT NULL AND deleted_at IS NULL;

-- 2) Booking channel: the front desk distinguishes walk-in and phone bookings ('staff' stays valid for old rows).
ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_source_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_source_check CHECK (source IN ('public', 'staff', 'phone', 'desk'));

-- 3) Optimistic concurrency: every change bumps the version; a stale page is refused instead of overwriting.
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1 CHECK (version > 0);

-- 4) Idempotent create: the same form submitted twice (double click, retry) returns the same appointment.
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS request_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS appointments_clinic_request_uq ON appointments (clinic_id, request_id) WHERE request_id IS NOT NULL;

-- 5) Cancellation: a fixed reason plus an optional note (was free text).
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS cancel_note text CHECK (cancel_note IS NULL OR length(cancel_note) <= 300);
UPDATE appointments SET cancel_reason = 'patient' WHERE cancel_reason = 'cancelled_by_patient';
UPDATE appointments SET cancel_note = left(cancel_reason, 300), cancel_reason = 'other'
  WHERE cancel_reason IS NOT NULL AND cancel_reason NOT IN ('patient', 'clinic', 'doctor', 'other', 'expired');
ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_cancel_reason_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_cancel_reason_check
  CHECK (cancel_reason IS NULL OR cancel_reason IN ('patient', 'clinic', 'doctor', 'other', 'expired'));

-- 6) Notice period for patient self-service: cancelling or moving via the e-mail link closes N hours before the visit.
ALTER TABLE clinics ADD COLUMN IF NOT EXISTS cancel_notice_hours integer NOT NULL DEFAULT 0 CHECK (cancel_notice_hours BETWEEN 0 AND 168);
GRANT UPDATE (cancel_notice_hours) ON clinics TO clinicsy_app;
