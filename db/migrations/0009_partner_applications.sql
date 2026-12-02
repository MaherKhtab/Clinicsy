-- 0009: applications to the partner programme, sent from the public /partners page.
-- Not tenant data: no clinic_id. The tenant/anonymous role cannot read or change the table; it may only
-- add one row through submit_partner_application(). The platform role reads and updates it (/admin).

CREATE TABLE partner_applications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name   text NOT NULL CHECK (length(full_name) BETWEEN 2 AND 120),
  company     text NOT NULL CHECK (length(company) BETWEEN 2 AND 160),
  email       text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  website     text CHECK (website IS NULL OR length(website) <= 300),
  kind        text NOT NULL CHECK (kind IN ('agency', 'it', 'consultant', 'other')),
  clinics     text NOT NULL CHECK (clinics IN ('none', '1_5', '6_20', '20_plus')),
  message     text CHECK (message IS NULL OR length(message) <= 1000),
  locale      text NOT NULL CHECK (locale IN ('ar', 'de', 'en')),
  consent_at  timestamptz NOT NULL,
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'accepted', 'declined')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX partner_applications_created_idx ON partner_applications (created_at DESC);
CREATE INDEX partner_applications_status_idx ON partner_applications (status, updated_at);

REVOKE ALL ON partner_applications FROM clinicsy_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON partner_applications TO clinicsy_platform;

-- The only way in for the public page: one validated insert, no read-back of other rows.
CREATE OR REPLACE FUNCTION submit_partner_application(
  p_full_name text, p_company text, p_email text, p_website text, p_kind text, p_clinics text, p_message text, p_locale text
) RETURNS uuid
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO partner_applications (full_name, company, email, website, kind, clinics, message, locale, consent_at)
  VALUES (p_full_name, p_company, lower(p_email), p_website, p_kind, p_clinics, p_message, p_locale, now())
  RETURNING id
$$;
ALTER FUNCTION submit_partner_application(text, text, text, text, text, text, text, text) OWNER TO clinicsy_platform;
REVOKE ALL ON FUNCTION submit_partner_application(text, text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_partner_application(text, text, text, text, text, text, text, text) TO clinicsy_app, clinicsy_platform;
