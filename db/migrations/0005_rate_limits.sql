-- P1-1: shared fixed-window rate limiter (works across app instances).
-- Keys are HMAC-hashed by the app before storage (they may contain IPs / e-mails).
-- Not directly accessible to the tenant role: only through rate_limit_hit().

CREATE TABLE rate_limits (
  key       text PRIMARY KEY,
  count     integer NOT NULL,
  reset_at  timestamptz NOT NULL
);
CREATE INDEX rate_limits_reset_idx ON rate_limits (reset_at);
REVOKE ALL ON rate_limits FROM clinicsy_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limits TO clinicsy_platform;

-- Atomic increment: a single upsert, so concurrent requests cannot both read a stale count.
CREATE OR REPLACE FUNCTION rate_limit_hit(p_key text, p_window_ms integer)
RETURNS TABLE (hits integer, reset_at timestamptz)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO rate_limits AS r (key, count, reset_at)
  VALUES (p_key, 1, now() + make_interval(secs => p_window_ms / 1000.0))
  ON CONFLICT (key) DO UPDATE SET
    count    = CASE WHEN r.reset_at <= now() THEN 1 ELSE r.count + 1 END,
    reset_at = CASE WHEN r.reset_at <= now() THEN now() + make_interval(secs => p_window_ms / 1000.0) ELSE r.reset_at END
  RETURNING r.count, r.reset_at
$$;
ALTER FUNCTION rate_limit_hit(text, integer) OWNER TO clinicsy_platform;
REVOKE ALL ON FUNCTION rate_limit_hit(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION rate_limit_hit(text, integer) TO clinicsy_app, clinicsy_platform;
