-- P2-1: TOTP two-factor authentication.
--   users.mfa_secret_enc     AES-256-GCM ciphertext of the base32 secret (key derived from SESSION_SECRET)
--   users.mfa_enabled_at     NULL until the user confirmed enrolment with a valid code
--   users.mfa_last_step      last accepted 30s time-step → a code can never be replayed
--   users.mfa_recovery_hashes HMAC hashes of one-time recovery codes
--   sessions.mfa_pending     password OK, second factor not yet provided → session grants nothing

ALTER TABLE users
  ADD COLUMN mfa_secret_enc text,
  ADD COLUMN mfa_enabled_at timestamptz,
  ADD COLUMN mfa_last_step bigint,
  ADD COLUMN mfa_recovery_hashes text[] NOT NULL DEFAULT '{}';

ALTER TABLE sessions ADD COLUMN mfa_pending boolean NOT NULL DEFAULT false;

GRANT UPDATE (mfa_secret_enc, mfa_enabled_at, mfa_last_step, mfa_recovery_hashes) ON users TO clinicsy_app;
GRANT UPDATE (mfa_pending) ON sessions TO clinicsy_app;

-- Session resolution now reports whether the second factor is still outstanding.
DROP FUNCTION auth_resolve_session(text);
CREATE FUNCTION auth_resolve_session(p_hash text)
RETURNS TABLE (session_id uuid, user_id uuid, mfa_pending boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.user_id, s.mfa_pending FROM sessions s WHERE s.token_hash = p_hash AND s.expires_at > now()
$$;
ALTER FUNCTION auth_resolve_session(text) OWNER TO clinicsy_platform;
REVOKE ALL ON FUNCTION auth_resolve_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_resolve_session(text) TO clinicsy_app, clinicsy_platform;

-- Login needs to know whether MFA applies before a session exists.
DROP FUNCTION auth_find_user_by_email(text);
CREATE FUNCTION auth_find_user_by_email(p_email text)
RETURNS TABLE (id uuid, password_hash text, email_verified_at timestamptz, mfa_enabled boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.password_hash, u.email_verified_at, u.mfa_enabled_at IS NOT NULL FROM users u WHERE lower(u.email) = lower(p_email)
$$;
ALTER FUNCTION auth_find_user_by_email(text) OWNER TO clinicsy_platform;
REVOKE ALL ON FUNCTION auth_find_user_by_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth_find_user_by_email(text) TO clinicsy_app, clinicsy_platform;
