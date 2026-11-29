import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withTenant } from "@/lib/db/tenant";
import { clinicMemberships, rolePermissions, roles } from "@/lib/db/schema";
import { pgErrorCode } from "@/lib/errors";
import { loadClinicContext } from "@/modules/rbac/context";
import { createRole, deleteRole, listRoles, setMemberRole, updateRole } from "@/modules/rbac/roles";
import { acceptInvitation, inviteStaff } from "@/modules/memberships/service";
import { listPatients } from "@/modules/patients/service";
import { getBillingOverview } from "@/modules/billing/service";

useTestDatabase();
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let A: Seed, B: Seed;
let frontDeskId = "";

beforeAll(async () => {
  A = await seedDemoClinic();
  B = await seedDemoClinic();
});

describe("P2-2 custom roles per clinic", () => {
  it("owner creates a role; it is visible only inside that clinic", async () => {
    const r = await createRole(A.ctx, { name: "Front desk (read-only)", permissions: ["appointments.read", "patients.read"] });
    frontDeskId = r.id;
    expect((await listRoles(A.ctx)).find((x) => x.id === r.id)?.permissions.sort()).toEqual(["appointments.read", "patients.read"]);
    expect((await listRoles(B.ctx)).some((x) => x.id === r.id)).toBe(false);
  });

  it("RLS: another clinic cannot read or modify the role's permissions", async () => {
    const seen = await withTenant({ clinicId: B.clinicId }, (tx) => tx.select().from(rolePermissions).where(eq(rolePermissions.roleId, frontDeskId)));
    expect(seen).toEqual([]);
    const err = await withTenant({ clinicId: B.clinicId }, (tx) => tx.insert(rolePermissions).values({ roleId: frontDeskId, permissionKey: "billing.manage" })).then(() => null, (e) => e);
    expect(pgErrorCode(err)).toBe("42501");
    const sysErr = await withTenant({ clinicId: A.clinicId }, async (tx) => {
      const [owner] = await tx.select().from(roles).where(eq(roles.key, "receptionist"));
      return tx.insert(rolePermissions).values({ roleId: owner!.id, permissionKey: "billing.manage" }); // tamper with a SYSTEM role
    }).then(() => null, (e) => e);
    expect(pgErrorCode(sysErr)).toBe("42501");
  });

  it("a member with the custom role gets exactly its permissions", async () => {
    const { token } = await inviteStaff(A.ctx, { email: "desk@a.test", roleKey: frontDeskId });
    const { userId } = await acceptInvitation(token, { newAccount: { fullName: "Desk Person", password: "Desk-pass-123" } });
    const ctx = await loadClinicContext(userId, A.slug);
    expect([...ctx.permissions].sort()).toEqual(["appointments.read", "patients.read"]);
    await expect(listPatients(ctx)).resolves.toBeTruthy();
    await expect(getBillingOverview(ctx)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("no privilege escalation: an admin cannot create or assign billing rights they don't hold", async () => {
    const { token } = await inviteStaff(A.ctx, { email: "adm@a.test", roleKey: "admin" });
    const { userId } = await acceptInvitation(token, { newAccount: { fullName: "Admin Person", password: "Admin-pass-123" } });
    const admin = await loadClinicContext(userId, A.slug);
    await expect(createRole(admin, { name: "Sneaky", permissions: ["billing.manage"] })).rejects.toMatchObject({ message: "cannot_grant_permissions" });
    const ownerOnly = await createRole(A.ctx, { name: "Billing clerk", permissions: ["billing.manage"] });
    const [desk] = await withTenant(A.ctx, (tx) => tx.select().from(clinicMemberships).where(eq(clinicMemberships.roleId, frontDeskId)));
    await expect(setMemberRole(admin, desk!.id, ownerOnly.id)).rejects.toMatchObject({ message: "cannot_grant_permissions" });
    await expect(setMemberRole(admin, desk!.id, "owner")).rejects.toThrow();
  });

  it("clinic B cannot use clinic A's role (service and DB trigger)", async () => {
    await expect(inviteStaff(B.ctx, { email: "x@b.test", roleKey: frontDeskId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    const err = await withTenant({ clinicId: B.clinicId, userId: B.userId }, async (tx) => {
      const [m] = await tx.select().from(clinicMemberships).where(eq(clinicMemberships.userId, B.userId));
      return tx.update(clinicMemberships).set({ roleId: frontDeskId }).where(eq(clinicMemberships.id, m!.id));
    }).then(() => null, (e) => e);
    expect(pgErrorCode(err)).toBe("23503");
  });

  it("updates take effect on the next request; roles in use cannot be deleted", async () => {
    await updateRole(A.ctx, frontDeskId, { name: "Front desk", permissions: ["appointments.read"] });
    const [desk] = await withTenant(A.ctx, (tx) => tx.select().from(clinicMemberships).where(eq(clinicMemberships.roleId, frontDeskId)));
    const ctx = await loadClinicContext(desk!.userId, A.slug);
    expect([...ctx.permissions]).toEqual(["appointments.read"]);
    await expect(deleteRole(A.ctx, frontDeskId)).rejects.toMatchObject({ message: "role_in_use" });
    await setMemberRole(A.ctx, desk!.id, "receptionist");
    await deleteRole(A.ctx, frontDeskId);
    expect((await listRoles(A.ctx)).some((r) => r.id === frontDeskId)).toBe(false);
  });
});
