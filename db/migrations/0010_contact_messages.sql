-- 0010: messages from the public /contact page. Same shape of access as partner_applications (0009):
-- the tenant/anonymous role may only add a row through submit_contact_message(); the platform role reads it in /admin.

CREATE TABLE contact_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name   text NOT NULL CHECK (length(full_name) BETWEEN 2 AND 120),
  email       text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  clinic      text CHECK (clinic IS NULL OR length(clinic) <= 160),
  topic       text NOT NULL CHECK (topic IN ('sales', 'support', 'billing', 'privacy', 'other')),
  message     text NOT NULL CHECK (length(message) BETWEEN 10 AND 2000),
  locale      text NOT NULL CHECK (locale IN ('ar', 'de', 'en')),
  user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  consent_at  timestamptz NOT NULL,
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'answered', 'closed')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX contact_messages_created_idx ON contact_messages (created_at DESC);
CREATE INDEX contact_messages_status_idx ON contact_messages (status, updated_at);

REVOKE ALL ON contact_messages FROM clinicsy_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON contact_messages TO clinicsy_platform;

-- p_user_id is set by the server from the session, never from the form.
CREATE OR REPLACE FUNCTION submit_contact_message(
  p_full_name text, p_email text, p_clinic text, p_topic text, p_message text, p_locale text, p_user_id uuid
) RETURNS uuid
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO contact_messages (full_name, email, clinic, topic, message, locale, user_id, consent_at)
  VALUES (p_full_name, lower(p_email), p_clinic, p_topic, p_message, p_locale, p_user_id, now())
  RETURNING id
$$;
ALTER FUNCTION submit_contact_message(text, text, text, text, text, text, uuid) OWNER TO clinicsy_platform;
REVOKE ALL ON FUNCTION submit_contact_message(text, text, text, text, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_contact_message(text, text, text, text, text, text, uuid) TO clinicsy_app, clinicsy_platform;
