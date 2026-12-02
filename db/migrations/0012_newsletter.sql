-- 0012: blog newsletter with double opt-in. Only the platform role touches this table (server code, after validation);
-- the tenant/anonymous role has no access. Unsubscribing deletes the row; unconfirmed rows are purged when their link expires.

CREATE TABLE newsletter_subscribers (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email               text NOT NULL UNIQUE CHECK (length(email) BETWEEN 3 AND 254 AND email = lower(email)),
  locale              text NOT NULL CHECK (locale IN ('ar', 'de', 'en')),
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed')),
  -- HMAC of the confirmation token (lib/crypto hashToken); cleared once confirmed.
  confirm_token_hash  text UNIQUE,
  confirm_expires_at  timestamptz,
  consent_at          timestamptz NOT NULL,
  confirmed_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (status = 'confirmed' OR (confirm_token_hash IS NOT NULL AND confirm_expires_at IS NOT NULL))
);
CREATE INDEX newsletter_pending_idx ON newsletter_subscribers (status, confirm_expires_at);

REVOKE ALL ON newsletter_subscribers FROM clinicsy_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON newsletter_subscribers TO clinicsy_platform;
