-- 0011: the /services/support, /services/integration and /services/consultations forms share the contact_messages inbox (0010).
-- Two new topics and three optional fields; the platform admin filters by topic in /admin.

ALTER TABLE contact_messages DROP CONSTRAINT IF EXISTS contact_messages_topic_check;
ALTER TABLE contact_messages ADD CONSTRAINT contact_messages_topic_check
  CHECK (topic IN ('sales', 'support', 'billing', 'privacy', 'other', 'integration', 'consultation'));

-- integration: the system the clinic wants connected. consultation: team size and preferred time of day for the setup call.
ALTER TABLE contact_messages ADD COLUMN software text CHECK (software IS NULL OR length(software) BETWEEN 2 AND 160);
ALTER TABLE contact_messages ADD COLUMN team_size text CHECK (team_size IS NULL OR team_size IN ('1', '2-5', '6-15', '16+'));
ALTER TABLE contact_messages ADD COLUMN call_time text CHECK (call_time IS NULL OR call_time IN ('morning', 'midday', 'afternoon'));
CREATE INDEX contact_messages_topic_idx ON contact_messages (topic, created_at DESC);

DROP FUNCTION submit_contact_message(text, text, text, text, text, text, uuid);

-- p_user_id is set by the server from the session, never from the form.
CREATE FUNCTION submit_contact_message(
  p_full_name text, p_email text, p_clinic text, p_topic text, p_message text, p_locale text, p_user_id uuid,
  p_software text, p_team_size text, p_call_time text
) RETURNS uuid
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO contact_messages (full_name, email, clinic, topic, message, locale, user_id, consent_at, software, team_size, call_time)
  VALUES (p_full_name, lower(p_email), p_clinic, p_topic, p_message, p_locale, p_user_id, now(), p_software, p_team_size, p_call_time)
  RETURNING id
$$;
ALTER FUNCTION submit_contact_message(text, text, text, text, text, text, uuid, text, text, text) OWNER TO clinicsy_platform;
REVOKE ALL ON FUNCTION submit_contact_message(text, text, text, text, text, text, uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_contact_message(text, text, text, text, text, text, uuid, text, text, text) TO clinicsy_app, clinicsy_platform;
