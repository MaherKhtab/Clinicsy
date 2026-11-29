-- P2-2: clinic-defined roles. role_permissions has no clinic_id of its own, so its RLS follows the
-- owning role: system roles (clinic_id IS NULL) are readable by everyone and writable by nobody;
-- a clinic role's permissions are readable/writable only inside that clinic's tenant context.

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions FORCE ROW LEVEL SECURITY;

CREATE POLICY role_permissions_read ON role_permissions FOR SELECT USING (
  EXISTS (SELECT 1 FROM roles r WHERE r.id = role_permissions.role_id AND (r.clinic_id IS NULL OR r.clinic_id = app_current_tenant()))
);
CREATE POLICY role_permissions_write ON role_permissions FOR ALL USING (
  EXISTS (SELECT 1 FROM roles r WHERE r.id = role_permissions.role_id AND r.clinic_id = app_current_tenant())
) WITH CHECK (
  EXISTS (SELECT 1 FROM roles r WHERE r.id = role_permissions.role_id AND r.clinic_id = app_current_tenant())
);

GRANT INSERT, DELETE ON role_permissions TO clinicsy_app;

-- A membership/invitation may only reference a system role or a role of the SAME clinic.
CREATE OR REPLACE FUNCTION assert_role_in_clinic() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM roles r WHERE r.id = NEW.role_id AND (r.clinic_id IS NULL OR r.clinic_id = NEW.clinic_id)) THEN
    RAISE EXCEPTION 'role does not belong to this clinic' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION assert_role_in_clinic() OWNER TO clinicsy_platform;

CREATE TRIGGER clinic_memberships_role_scope BEFORE INSERT OR UPDATE OF role_id ON clinic_memberships
  FOR EACH ROW EXECUTE FUNCTION assert_role_in_clinic();
CREATE TRIGGER invitations_role_scope BEFORE INSERT OR UPDATE OF role_id ON invitations
  FOR EACH ROW EXECUTE FUNCTION assert_role_in_clinic();

-- Deleting a clinic role that is still assigned must fail (memberships.role_id has no ON DELETE).
