-- Clinicsy core schema.
-- Conventions:
--   * Every clinic-owned table carries clinic_id NOT NULL and composite indexes that start with clinic_id.
--   * Cross-table references inside a tenant use COMPOSITE foreign keys (clinic_id, x_id) so that a row can
--     never point at another clinic's row (FK checks bypass RLS, so this matters).
--   * All instants are timestamptz (UTC). Local wall-clock rules (working hours) are `time` + branch timezone.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- Global identity
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email             text NOT NULL,
  password_hash     text NOT NULL,
  full_name         text NOT NULL,
  locale            text NOT NULL DEFAULT 'en' CHECK (locale IN ('ar','de','en')),
  email_verified_at timestamptz,
  is_platform_admin boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email));

CREATE TABLE sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  user_agent  text
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE user_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     text NOT NULL CHECK (purpose IN ('verify_email','reset_password')),
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_tokens_user_idx ON user_tokens (user_id, purpose);

-- ---------------------------------------------------------------------------
-- Tenants
-- ---------------------------------------------------------------------------
CREATE TABLE clinics (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                    text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  name                    text NOT NULL,
  timezone                text NOT NULL DEFAULT 'Europe/Berlin',
  default_locale          text NOT NULL DEFAULT 'de' CHECK (default_locale IN ('ar','de','en')),
  currency                text NOT NULL DEFAULT 'EUR' CHECK (currency ~ '^[A-Z]{3}$'),
  contact_email           text,
  contact_phone           text,
  status                  text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  onboarding_step         smallint NOT NULL DEFAULT 1,
  onboarding_completed_at timestamptz,
  booking_lead_minutes    integer NOT NULL DEFAULT 60 CHECK (booking_lead_minutes >= 0),
  booking_horizon_days    integer NOT NULL DEFAULT 60 CHECK (booking_horizon_days BETWEEN 1 AND 365),
  slot_interval_minutes   integer NOT NULL DEFAULT 15 CHECK (slot_interval_minutes IN (5,10,15,20,30,60)),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- RBAC
-- ---------------------------------------------------------------------------
CREATE TABLE permissions (
  key         text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE roles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id  uuid REFERENCES clinics(id) ON DELETE CASCADE, -- NULL = system role shared by all clinics
  key        text NOT NULL,
  name       text NOT NULL,
  is_system  boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX roles_system_key_uq ON roles (key) WHERE clinic_id IS NULL;
CREATE UNIQUE INDEX roles_clinic_key_uq ON roles (clinic_id, key) WHERE clinic_id IS NOT NULL;

CREATE TABLE role_permissions (
  role_id        uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_key)
);

-- ---------------------------------------------------------------------------
-- Clinic structure
-- ---------------------------------------------------------------------------
CREATE TABLE branches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name        text NOT NULL,
  address     text,
  city        text,
  phone       text,
  timezone    text NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id)
);
CREATE INDEX branches_clinic_idx ON branches (clinic_id, is_active);

CREATE TABLE doctors (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id    uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  title        text,
  specialty    text,
  bio          text,
  photo_url    text CHECK (photo_url IS NULL OR photo_url ~ '^https://'),
  email        text,
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id)
);
CREATE INDEX doctors_clinic_idx ON doctors (clinic_id, is_active);

CREATE TABLE services (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id        uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name             text NOT NULL,
  description      text,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 5 AND 480),
  buffer_minutes   integer NOT NULL DEFAULT 0 CHECK (buffer_minutes BETWEEN 0 AND 120),
  price_cents      integer CHECK (price_cents IS NULL OR price_cents >= 0),
  is_public        boolean NOT NULL DEFAULT true,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, id)
);
CREATE INDEX services_clinic_idx ON services (clinic_id, is_active);

CREATE TABLE doctor_services (
  clinic_id  uuid NOT NULL,
  doctor_id  uuid NOT NULL,
  service_id uuid NOT NULL,
  PRIMARY KEY (clinic_id, doctor_id, service_id),
  FOREIGN KEY (clinic_id, doctor_id)  REFERENCES doctors (clinic_id, id)  ON DELETE CASCADE,
  FOREIGN KEY (clinic_id, service_id) REFERENCES services (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX doctor_services_service_idx ON doctor_services (clinic_id, service_id);

-- weekday: 0 = Sunday ... 6 = Saturday. doctor_id NULL = branch opening hours.
CREATE TABLE working_hours (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   uuid NOT NULL,
  branch_id   uuid NOT NULL,
  doctor_id   uuid,
  weekday     smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time  time NOT NULL,
  end_time    time NOT NULL,
  kind        text NOT NULL DEFAULT 'open' CHECK (kind IN ('open','break')),
  CHECK (start_time < end_time),
  FOREIGN KEY (clinic_id, branch_id) REFERENCES branches (clinic_id, id) ON DELETE CASCADE,
  FOREIGN KEY (clinic_id, doctor_id) REFERENCES doctors (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX working_hours_lookup_idx ON working_hours (clinic_id, branch_id, doctor_id, weekday);

CREATE TABLE availability_exceptions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   uuid NOT NULL,
  branch_id   uuid,  -- NULL = whole clinic
  doctor_id   uuid,  -- NULL = everyone in scope
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  kind        text NOT NULL DEFAULT 'closed' CHECK (kind IN ('closed','open')),
  reason      text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (starts_at < ends_at),
  FOREIGN KEY (clinic_id, branch_id) REFERENCES branches (clinic_id, id) ON DELETE CASCADE,
  FOREIGN KEY (clinic_id, doctor_id) REFERENCES doctors (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX availability_exceptions_range_idx ON availability_exceptions (clinic_id, starts_at, ends_at);

-- ---------------------------------------------------------------------------
-- Memberships & invitations
-- ---------------------------------------------------------------------------
CREATE TABLE clinic_memberships (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id     uuid NOT NULL REFERENCES roles(id),
  branch_ids  uuid[],          -- NULL = all branches
  doctor_id   uuid,            -- set when the member IS a doctor: scope to own appointments
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, user_id),
  FOREIGN KEY (clinic_id, doctor_id) REFERENCES doctors (clinic_id, id) ON DELETE SET NULL (doctor_id)
);
CREATE INDEX clinic_memberships_user_idx ON clinic_memberships (user_id);

CREATE TABLE invitations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  email       text NOT NULL,
  role_id     uuid NOT NULL REFERENCES roles(id),
  branch_ids  uuid[],
  doctor_id   uuid,
  token_hash  text NOT NULL UNIQUE,
  invited_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  expires_at  timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (clinic_id, doctor_id) REFERENCES doctors (clinic_id, id) ON DELETE SET NULL (doctor_id)
);
CREATE INDEX invitations_clinic_idx ON invitations (clinic_id, created_at DESC);

CREATE TABLE audit_logs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id      uuid REFERENCES clinics(id) ON DELETE CASCADE, -- NULL = platform-level action
  actor_user_id  uuid REFERENCES users(id) ON DELETE SET NULL,
  action         text NOT NULL,
  entity_type    text,
  entity_id      text,
  metadata       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_clinic_idx ON audit_logs (clinic_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- Patients (administrative data only: NO diagnoses, prescriptions or medical records)
-- ---------------------------------------------------------------------------
CREATE TABLE patients (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id           uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  full_name           text NOT NULL,
  email               text,
  phone               text,
  date_of_birth       date,
  preferred_locale    text NOT NULL DEFAULT 'en' CHECK (preferred_locale IN ('ar','de','en')),
  consent_privacy_at  timestamptz,
  consent_marketing   boolean NOT NULL DEFAULT false,
  admin_note          text CHECK (admin_note IS NULL OR length(admin_note) <= 500),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  UNIQUE (clinic_id, id)
);
CREATE UNIQUE INDEX patients_clinic_email_uq ON patients (clinic_id, lower(email)) WHERE email IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX patients_clinic_name_idx ON patients (clinic_id, full_name);

-- ---------------------------------------------------------------------------
-- Appointments
-- ---------------------------------------------------------------------------
CREATE TABLE appointments (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id           uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  branch_id           uuid NOT NULL,
  doctor_id           uuid NOT NULL,
  service_id          uuid NOT NULL,
  patient_id          uuid NOT NULL,
  starts_at           timestamptz NOT NULL,
  ends_at             timestamptz NOT NULL,
  blocked_until       timestamptz NOT NULL, -- ends_at + service buffer
  status              text NOT NULL DEFAULT 'confirmed'
                       CHECK (status IN ('pending','confirmed','cancelled','completed','no_show')),
  source              text NOT NULL DEFAULT 'staff' CHECK (source IN ('public','staff')),
  patient_note        text CHECK (patient_note IS NULL OR length(patient_note) <= 500),
  cancel_reason       text,
  created_by_user_id  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  during              tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, blocked_until, '[)')) STORED,
  CHECK (starts_at < ends_at AND ends_at <= blocked_until),
  UNIQUE (clinic_id, id),
  FOREIGN KEY (clinic_id, branch_id)  REFERENCES branches (clinic_id, id),
  FOREIGN KEY (clinic_id, doctor_id)  REFERENCES doctors  (clinic_id, id),
  FOREIGN KEY (clinic_id, service_id) REFERENCES services (clinic_id, id),
  FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id),
  -- Last line of defence against double booking: no two active appointments of one doctor may overlap.
  CONSTRAINT appointments_no_overlap EXCLUDE USING gist (
    clinic_id WITH =, doctor_id WITH =, during WITH &&
  ) WHERE (status IN ('pending','confirmed'))
);
CREATE INDEX appointments_clinic_start_idx ON appointments (clinic_id, starts_at);
CREATE INDEX appointments_clinic_doctor_idx ON appointments (clinic_id, doctor_id, starts_at);
CREATE INDEX appointments_clinic_patient_idx ON appointments (clinic_id, patient_id);

CREATE TABLE appointment_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id       uuid NOT NULL,
  appointment_id  uuid NOT NULL,
  type            text NOT NULL,
  actor_kind      text NOT NULL CHECK (actor_kind IN ('staff','patient','system')),
  actor_user_id   uuid REFERENCES users(id) ON DELETE SET NULL,
  data            jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (clinic_id, appointment_id) REFERENCES appointments (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX appointment_events_appt_idx ON appointment_events (clinic_id, appointment_id, created_at);

-- Patient self-service links. Only a SHA-256 of the token is stored.
CREATE TABLE appointment_access_tokens (
  token_hash      text PRIMARY KEY,
  clinic_id       uuid NOT NULL,
  appointment_id  uuid NOT NULL,
  expires_at      timestamptz NOT NULL,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (clinic_id, appointment_id) REFERENCES appointments (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX appointment_access_tokens_appt_idx ON appointment_access_tokens (clinic_id, appointment_id);

-- ---------------------------------------------------------------------------
-- Website builder
-- ---------------------------------------------------------------------------
CREATE TABLE website_configs (
  clinic_id             uuid PRIMARY KEY REFERENCES clinics(id) ON DELETE CASCADE,
  template_key          text NOT NULL,
  theme                 jsonb NOT NULL,
  enabled_locales       text[] NOT NULL DEFAULT ARRAY['de']::text[],
  default_locale        text NOT NULL DEFAULT 'de',
  draft_updated_at      timestamptz NOT NULL DEFAULT now(),
  published_version_id  uuid,
  published_at          timestamptz
);

CREATE TABLE website_pages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id       uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  page_key        text NOT NULL CHECK (page_key ~ '^[a-z0-9-]{1,40}$'),
  sort            integer NOT NULL DEFAULT 0,
  draft_sections  jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (clinic_id, page_key)
);

CREATE TABLE website_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id       uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  version_number  integer NOT NULL,
  snapshot        jsonb NOT NULL,
  published_by    uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, version_number),
  UNIQUE (clinic_id, id)
);

ALTER TABLE website_configs
  ADD CONSTRAINT website_configs_published_fk
  FOREIGN KEY (clinic_id, published_version_id) REFERENCES website_versions (clinic_id, id);

CREATE TABLE clinic_domains (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id           uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  hostname            text NOT NULL CHECK (hostname = lower(hostname)),
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','failed')),
  verification_token  text NOT NULL,
  verified_at         timestamptz,
  last_checked_at     timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX clinic_domains_hostname_uq ON clinic_domains (hostname);
CREATE INDEX clinic_domains_clinic_idx ON clinic_domains (clinic_id);

-- ---------------------------------------------------------------------------
-- Platform billing (clinic -> Clinicsy). Patient payments are intentionally NOT modelled here.
-- ---------------------------------------------------------------------------
CREATE TABLE plans (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key          text NOT NULL UNIQUE,
  name         text NOT NULL,
  price_cents  integer NOT NULL,
  currency     text NOT NULL DEFAULT 'EUR',
  interval     text NOT NULL DEFAULT 'month' CHECK (interval IN ('month','year')),
  sort         integer NOT NULL DEFAULT 0,
  is_active    boolean NOT NULL DEFAULT true
);

CREATE TABLE plan_features (
  plan_id      uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  feature_key  text NOT NULL,
  enabled      boolean NOT NULL DEFAULT true,
  limit_value  integer, -- NULL = unlimited (when enabled)
  PRIMARY KEY (plan_id, feature_key)
);

CREATE TABLE subscriptions (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id               uuid NOT NULL UNIQUE REFERENCES clinics(id) ON DELETE CASCADE,
  plan_id                 uuid NOT NULL REFERENCES plans(id),
  status                  text NOT NULL CHECK (status IN ('trialing','active','past_due','canceled','incomplete','unpaid')),
  stripe_customer_id      text,
  stripe_subscription_id  text UNIQUE,
  trial_ends_at           timestamptz,
  current_period_end      timestamptz,
  cancel_at_period_end    boolean NOT NULL DEFAULT false,
  updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_customer_idx ON subscriptions (stripe_customer_id);

CREATE TABLE invoices (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id           uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  stripe_invoice_id   text NOT NULL UNIQUE,
  amount_cents        integer NOT NULL,
  currency            text NOT NULL,
  status              text NOT NULL,
  hosted_invoice_url  text,
  period_start        timestamptz,
  period_end          timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invoices_clinic_idx ON invoices (clinic_id, created_at DESC);

CREATE TABLE webhook_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider      text NOT NULL,
  event_id      text NOT NULL,
  type          text NOT NULL,
  payload       jsonb NOT NULL,
  received_at   timestamptz NOT NULL DEFAULT now(),
  processed_at  timestamptz,
  error         text,
  UNIQUE (provider, event_id)
);

-- ---------------------------------------------------------------------------
-- Notifications (outbox + worker)
-- ---------------------------------------------------------------------------
CREATE TABLE notification_jobs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id        uuid REFERENCES clinics(id) ON DELETE CASCADE, -- NULL for platform mail (auth)
  kind             text NOT NULL,
  appointment_id   uuid,
  recipient_email  text NOT NULL,
  locale           text NOT NULL DEFAULT 'en',
  payload          jsonb NOT NULL DEFAULT '{}'::jsonb,
  run_at           timestamptz NOT NULL DEFAULT now(),
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed','skipped')),
  attempts         integer NOT NULL DEFAULT 0,
  max_attempts     integer NOT NULL DEFAULT 5,
  last_error       text,
  dedupe_key       text NOT NULL UNIQUE,
  locked_at        timestamptz,
  sent_at          timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notification_jobs_due_idx ON notification_jobs (status, run_at);
CREATE INDEX notification_jobs_clinic_idx ON notification_jobs (clinic_id, created_at DESC);

CREATE TABLE notification_logs (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id            uuid REFERENCES clinics(id) ON DELETE CASCADE,
  job_id               uuid NOT NULL REFERENCES notification_jobs(id) ON DELETE CASCADE,
  status               text NOT NULL,
  provider_message_id  text,
  error                text,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notification_logs_clinic_idx ON notification_logs (clinic_id, created_at DESC);
