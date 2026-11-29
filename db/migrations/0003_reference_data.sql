-- Reference data: permissions, system roles, plans and plan entitlements. Idempotent.

INSERT INTO permissions (key, description) VALUES
  ('appointments.read',   'View appointments and calendar'),
  ('appointments.create', 'Create appointments'),
  ('appointments.update', 'Reschedule / change appointment status'),
  ('appointments.cancel', 'Cancel appointments'),
  ('patients.read',       'View patient administrative records'),
  ('patients.manage',     'Create / edit / erase patient records'),
  ('doctors.manage',      'Manage doctors and their schedules'),
  ('services.manage',     'Manage services'),
  ('branches.manage',     'Manage branches, opening hours and closures'),
  ('website.edit',        'Edit website draft'),
  ('website.publish',     'Publish website and manage domains'),
  ('billing.manage',      'Manage subscription and invoices'),
  ('staff.invite',        'Invite and manage staff'),
  ('settings.manage',     'Change clinic settings'),
  ('audit.read',          'Read the audit log')
ON CONFLICT (key) DO UPDATE SET description = EXCLUDED.description;

INSERT INTO roles (clinic_id, key, name, is_system) VALUES
  (NULL, 'owner',        'Owner',        true),
  (NULL, 'admin',        'Administrator', true),
  (NULL, 'receptionist', 'Receptionist', true),
  (NULL, 'doctor',       'Doctor',       true)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_key)
SELECT r.id, p.key FROM roles r CROSS JOIN permissions p
WHERE r.clinic_id IS NULL AND (
     r.key = 'owner'
  OR (r.key = 'admin' AND p.key <> 'billing.manage')
  OR (r.key = 'receptionist' AND p.key IN ('appointments.read','appointments.create','appointments.update',
                                           'appointments.cancel','patients.read','patients.manage'))
  OR (r.key = 'doctor' AND p.key IN ('appointments.read','appointments.update','patients.read'))
)
ON CONFLICT DO NOTHING;

INSERT INTO plans (key, name, price_cents, currency, interval, sort) VALUES
  ('starter',        'Starter',        4900,  'EUR', 'month', 1),
  ('professional',   'Professional',   9900,  'EUR', 'month', 2),
  ('multi_location', 'Multi-location', 19900, 'EUR', 'month', 3)
ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, price_cents = EXCLUDED.price_cents, sort = EXCLUDED.sort;

INSERT INTO plan_features (plan_id, feature_key, enabled, limit_value)
SELECT p.id, f.feature_key, f.enabled, f.limit_value
FROM plans p
JOIN (VALUES
  ('starter',        'branches',        true,  1),
  ('starter',        'doctors',         true,  3),
  ('starter',        'staff',           true,  3),
  ('starter',        'website_locales', true,  2),
  ('starter',        'custom_domain',   false, NULL),
  ('starter',        'email_reminders', true,  NULL),
  ('professional',   'branches',        true,  1),
  ('professional',   'doctors',         true,  10),
  ('professional',   'staff',           true,  10),
  ('professional',   'website_locales', true,  3),
  ('professional',   'custom_domain',   true,  1),
  ('professional',   'email_reminders', true,  NULL),
  ('multi_location', 'branches',        true,  10),
  ('multi_location', 'doctors',         true,  50),
  ('multi_location', 'staff',           true,  50),
  ('multi_location', 'website_locales', true,  3),
  ('multi_location', 'custom_domain',   true,  5),
  ('multi_location', 'email_reminders', true,  NULL)
) AS f(plan_key, feature_key, enabled, limit_value) ON f.plan_key = p.key
ON CONFLICT (plan_id, feature_key) DO UPDATE SET enabled = EXCLUDED.enabled, limit_value = EXCLUDED.limit_value;
