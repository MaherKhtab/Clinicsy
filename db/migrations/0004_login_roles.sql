-- P0-1: separate LOGIN roles per pool so request traffic can never assume the BYPASSRLS role.
--
--   clinicsy_tenant_login   → member of clinicsy_app ONLY        (DATABASE_URL, all request traffic)
--   clinicsy_platform_login → member of clinicsy_platform + app  (DATABASE_URL_PLATFORM: admin, webhooks, worker)
--
-- NOINHERIT: a login role has no table privileges by itself; it must SET ROLE explicitly (done by
-- src/lib/db/tenant.ts). Passwords are set by operations, never in migrations:
--   ALTER ROLE clinicsy_tenant_login PASSWORD '...';  ALTER ROLE clinicsy_platform_login PASSWORD '...';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clinicsy_tenant_login') THEN
    CREATE ROLE clinicsy_tenant_login LOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'clinicsy_platform_login') THEN
    CREATE ROLE clinicsy_platform_login LOGIN NOINHERIT;
  END IF;
END $$;

GRANT clinicsy_app TO clinicsy_tenant_login;
GRANT clinicsy_app, clinicsy_platform TO clinicsy_platform_login;

-- SECURITY DEFINER lookups must not depend on the migration owner being a superuser: with FORCE RLS
-- a non-superuser owner would see no rows. Owning them by the BYPASSRLS role makes them correct
-- everywhere; each function still returns only routing keys for an exact secret/host match.
-- (Non-superuser owner changes require the new owner to hold CREATE on the schema.)
GRANT CREATE ON SCHEMA public TO clinicsy_platform;
ALTER FUNCTION resolve_appointment_token(text) OWNER TO clinicsy_platform;
ALTER FUNCTION resolve_invitation_token(text) OWNER TO clinicsy_platform;
ALTER FUNCTION resolve_clinic_by_host(text) OWNER TO clinicsy_platform;
ALTER FUNCTION hostname_taken(text) OWNER TO clinicsy_platform;
ALTER FUNCTION auth_find_user_by_email(text) OWNER TO clinicsy_platform;
ALTER FUNCTION auth_resolve_session(text) OWNER TO clinicsy_platform;
ALTER FUNCTION auth_resolve_user_token(text, text) OWNER TO clinicsy_platform;

-- Trial bootstrap without elevating the request transaction: only the active OWNER of the current
-- tenant may call it, and only once per clinic.
CREATE OR REPLACE FUNCTION bootstrap_trial_subscription(p_clinic uuid, p_days integer DEFAULT 14)
RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_clinic IS NULL OR p_clinic IS DISTINCT FROM app_current_tenant() THEN
    RAISE EXCEPTION 'tenant mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_days < 1 OR p_days > 30 THEN
    RAISE EXCEPTION 'invalid trial length' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM clinic_memberships m JOIN roles r ON r.id = m.role_id
    WHERE m.clinic_id = p_clinic AND m.user_id = app_current_user() AND m.status = 'active' AND r.key = 'owner'
  ) THEN
    RAISE EXCEPTION 'only the clinic owner may start a trial' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM subscriptions WHERE clinic_id = p_clinic) THEN
    RAISE EXCEPTION 'subscription already exists' USING ERRCODE = '42501';
  END IF;
  INSERT INTO subscriptions (clinic_id, plan_id, status, trial_ends_at)
  SELECT p_clinic, p.id, 'trialing', now() + make_interval(days => p_days) FROM plans p WHERE p.key = 'professional';
END $$;
ALTER FUNCTION bootstrap_trial_subscription(uuid, integer) OWNER TO clinicsy_platform;
REVOKE ALL ON FUNCTION bootstrap_trial_subscription(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION bootstrap_trial_subscription(uuid, integer) TO clinicsy_app;
