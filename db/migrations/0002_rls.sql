-- Row-Level Security: the second, database-enforced layer of tenant isolation.
--
-- Runtime model
--   The application connects with a login role, and EVERY unit of work runs inside a transaction that does
--     SET LOCAL ROLE clinicsy_app;                          -- non-superuser, no BYPASSRLS
--     SELECT set_config('app.current_tenant_id', $1, true); -- transaction-scoped
--     SELECT set_config('app.current_user_id',  $2, true);
--   Platform-owner work (admin panel, webhook processing, notification worker) uses
--     SET LOCAL ROLE clinicsy_platform;                      -- BYPASSRLS, only from server-side code paths
--   Missing tenant context => app_current_tenant() IS NULL => tenant tables return zero rows and reject writes.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clinicsy_app') THEN
    CREATE ROLE clinicsy_app NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clinicsy_platform') THEN
    CREATE ROLE clinicsy_platform NOLOGIN BYPASSRLS;
  END IF;
END $$;

-- The login role that runs migrations must be able to switch into both roles.
DO $$
BEGIN
  EXECUTE format('GRANT clinicsy_app TO %I', current_user);
  EXECUTE format('GRANT clinicsy_platform TO %I', current_user);
EXCEPTION WHEN others THEN
  -- superusers (local docker / PGlite) can SET ROLE anyway
  NULL;
END $$;

GRANT USAGE ON SCHEMA public TO clinicsy_app, clinicsy_platform;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO clinicsy_app, clinicsy_platform;
REVOKE ALL ON _migrations FROM clinicsy_app, clinicsy_platform;
-- Reference data is read-only for the tenant role.
REVOKE INSERT, UPDATE, DELETE ON permissions, role_permissions, plans, plan_features, webhook_events FROM clinicsy_app;
REVOKE SELECT ON webhook_events FROM clinicsy_app;
-- Billing state is written only by the platform (Stripe webhooks / trial bootstrap).
REVOKE INSERT, UPDATE, DELETE ON subscriptions, invoices FROM clinicsy_app;
-- Privilege-bearing columns are not writable by the tenant role (column-level grants).
REVOKE UPDATE ON users FROM clinicsy_app;
GRANT UPDATE (full_name, locale, password_hash, email_verified_at, updated_at) ON users TO clinicsy_app;
REVOKE UPDATE ON clinics FROM clinicsy_app;
GRANT UPDATE (name, timezone, default_locale, currency, contact_email, contact_phone, onboarding_step,
              onboarding_completed_at, booking_lead_minutes, booking_horizon_days, slot_interval_minutes, updated_at)
  ON clinics TO clinicsy_app;
REVOKE DELETE ON clinics, users, audit_logs FROM clinicsy_app;
REVOKE UPDATE ON audit_logs, website_versions FROM clinicsy_app; -- append-only

CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS uuid
  LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.current_tenant_id', true), '')::uuid $$;

CREATE OR REPLACE FUNCTION app_current_user() RETURNS uuid
  LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.current_user_id', true), '')::uuid $$;

-- ---------------------------------------------------------------------------
-- Standard tenant tables: clinic_id must equal the transaction tenant, for reads AND writes.
-- ---------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'branches','doctors','services','doctor_services','working_hours','availability_exceptions',
    'invitations','patients','appointments','appointment_events','appointment_access_tokens',
    'website_configs','website_pages','website_versions','clinic_domains',
    'subscriptions','invoices','notification_jobs','notification_logs','audit_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (clinic_id = app_current_tenant()) WITH CHECK (clinic_id = app_current_tenant())',
      t);
  END LOOP;
END $$;

-- Memberships: tenant-scoped, plus a user may read their OWN memberships across clinics (clinic switcher).
ALTER TABLE clinic_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON clinic_memberships
  USING (clinic_id = app_current_tenant()) WITH CHECK (clinic_id = app_current_tenant());
CREATE POLICY member_self_read ON clinic_memberships FOR SELECT
  USING (user_id = app_current_user());

-- Roles: system roles are visible to every tenant; clinic-defined roles only to their clinic.
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;
CREATE POLICY roles_read ON roles FOR SELECT USING (clinic_id IS NULL OR clinic_id = app_current_tenant());
CREATE POLICY roles_write ON roles FOR ALL
  USING (clinic_id = app_current_tenant()) WITH CHECK (clinic_id = app_current_tenant());

-- Clinics: public directory data is readable (needed to resolve slugs for public sites);
-- only the current tenant may update itself. Creation happens during signup (no tenant yet).
ALTER TABLE clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinics FORCE ROW LEVEL SECURITY;
CREATE POLICY clinics_read ON clinics FOR SELECT USING (true);
CREATE POLICY clinics_insert ON clinics FOR INSERT WITH CHECK (true);
CREATE POLICY clinics_update ON clinics FOR UPDATE
  USING (id = app_current_tenant()) WITH CHECK (id = app_current_tenant());

-- Identity tables: a user can only see/modify their own row via the tenant role.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
CREATE POLICY users_self ON users USING (id = app_current_user()) WITH CHECK (id = app_current_user());
-- Co-members of the current clinic are visible (staff list).
CREATE POLICY users_comembers ON users FOR SELECT USING (
  EXISTS (SELECT 1 FROM clinic_memberships m WHERE m.user_id = users.id AND m.clinic_id = app_current_tenant())
);
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY sessions_self ON sessions USING (user_id = app_current_user()) WITH CHECK (user_id = app_current_user());
ALTER TABLE user_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_tokens FORCE ROW LEVEL SECURITY;
CREATE POLICY user_tokens_self ON user_tokens USING (user_id = app_current_user()) WITH CHECK (user_id = app_current_user());

-- ---------------------------------------------------------------------------
-- Narrow, audited entry points that must work BEFORE a tenant is known.
-- SECURITY DEFINER + fixed search_path; each returns only the routing keys it needs.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION resolve_appointment_token(p_hash text)
RETURNS TABLE (clinic_id uuid, appointment_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.clinic_id, t.appointment_id FROM appointment_access_tokens t
  WHERE t.token_hash = p_hash AND t.revoked_at IS NULL AND t.expires_at > now()
$$;

CREATE OR REPLACE FUNCTION resolve_invitation_token(p_hash text)
RETURNS TABLE (invitation_id uuid, clinic_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, i.clinic_id FROM invitations i
  WHERE i.token_hash = p_hash AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
$$;

CREATE OR REPLACE FUNCTION resolve_clinic_by_host(p_host text)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d.clinic_id FROM clinic_domains d WHERE d.hostname = lower(p_host) AND d.status = 'verified' LIMIT 1
$$;

CREATE OR REPLACE FUNCTION hostname_taken(p_host text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM clinic_domains WHERE hostname = lower(p_host))
$$;

-- Auth flows resolve a user before a session exists.
CREATE OR REPLACE FUNCTION auth_find_user_by_email(p_email text)
RETURNS TABLE (id uuid, password_hash text, email_verified_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.password_hash, u.email_verified_at FROM users u WHERE lower(u.email) = lower(p_email)
$$;

CREATE OR REPLACE FUNCTION auth_resolve_session(p_hash text)
RETURNS TABLE (session_id uuid, user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.user_id FROM sessions s WHERE s.token_hash = p_hash AND s.expires_at > now()
$$;

CREATE OR REPLACE FUNCTION auth_resolve_user_token(p_hash text, p_purpose text)
RETURNS TABLE (token_id uuid, user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id, t.user_id FROM user_tokens t
  WHERE t.token_hash = p_hash AND t.purpose = p_purpose AND t.used_at IS NULL AND t.expires_at > now()
$$;

REVOKE ALL ON FUNCTION resolve_appointment_token(text), resolve_invitation_token(text), resolve_clinic_by_host(text),
  hostname_taken(text), auth_find_user_by_email(text), auth_resolve_session(text), auth_resolve_user_token(text, text)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resolve_appointment_token(text), resolve_invitation_token(text), resolve_clinic_by_host(text),
  hostname_taken(text), auth_find_user_by_email(text), auth_resolve_session(text), auth_resolve_user_token(text, text)
  TO clinicsy_app, clinicsy_platform;
GRANT EXECUTE ON FUNCTION app_current_tenant(), app_current_user() TO clinicsy_app, clinicsy_platform;
