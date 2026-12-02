import { describe, expect, it } from "vitest";
import { useTestDatabase } from "../helpers/db";
import { confirmEmail, seedDemoClinic } from "../helpers/fixtures";
import { loadClinicContext } from "@/modules/rbac/context";
import { publish } from "@/modules/website/service";
import { inviteStaff } from "@/modules/memberships/service";
import { addDomain } from "@/modules/domains/service";
import { createDoctor } from "@/modules/doctors/service";

useTestDatabase();

describe("P1-2 confirmed e-mail required for outward-facing actions", () => {
  it("blocks publish / invite / domains until the owner confirms, then allows them", async () => {
    const C = await seedDemoClinic({ verifyEmail: false });
    expect(C.ctx.emailVerified).toBe(false);
    await expect(publish(C.ctx)).rejects.toMatchObject({ code: "FORBIDDEN", message: "email_not_verified" });
    await expect(inviteStaff(C.ctx, { email: "a@example.test", roleKey: "receptionist" })).rejects.toMatchObject({ message: "email_not_verified" });
    await expect(addDomain(C.ctx, "www.praxis-unverified.de")).rejects.toMatchObject({ message: "email_not_verified" });
    // internal setup keeps working while unconfirmed
    await expect(createDoctor(C.ctx, { displayName: "Dr. Z" })).resolves.toBeTruthy();

    await confirmEmail(C.email);
    const ctx = await loadClinicContext(C.userId, C.slug); // status is re-read from the DB per request
    expect(ctx.emailVerified).toBe(true);
    await expect(publish(ctx)).resolves.toMatchObject({ versionNumber: 1 });
    await expect(inviteStaff(ctx, { email: "a@example.test", roleKey: "receptionist" })).resolves.toBeTruthy();
  });
});
