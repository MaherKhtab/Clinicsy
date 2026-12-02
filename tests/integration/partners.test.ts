import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { ZodError } from "zod";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withAnon, withPlatform } from "@/lib/db/tenant";
import { auditLogs, partnerApplications } from "@/lib/db/schema";
import { resetRateLimits } from "@/lib/rate-limit";
import { listPartnerApplications, PARTNER_RATE, setPartnerApplicationStatus, submitPartnerApplication } from "@/modules/partners/service";
import { runRetentionCleanup } from "@/modules/maintenance/service";

useTestDatabase();

const valid = {
  fullName: "Mira Example", company: "Example Web", email: "Mira@Agency.example", website: "agency.example",
  kind: "agency", clinics: "1_5", message: "We build sites for three dental clinics.", locale: "en", consent: true,
};
const meta = { ip: "203.0.113.7" };
let adminId = "";

beforeAll(async () => {
  adminId = (await seedDemoClinic()).userId;
});

beforeEach(async () => {
  await resetRateLimits();
  await withPlatform((tx) => tx.delete(partnerApplications));
});

describe("partner applications (/partners)", () => {
  it("saves a valid application, with the email lower-cased", async () => {
    const { id } = await submitPartnerApplication(valid, meta);
    expect(id).toBeTruthy();
    const [row] = await listPartnerApplications();
    expect(row).toMatchObject({ id, email: "mira@agency.example", kind: "agency", clinics: "1_5", status: "new", locale: "en" });
    expect(row?.consentAt).toBeInstanceOf(Date);
  });

  it("does not let the public role read the table", async () => {
    await submitPartnerApplication(valid, meta);
    await expect(withAnon((tx) => tx.select().from(partnerApplications))).rejects.toThrow();
  });

  it("rejects missing consent, a bad email and an unknown kind", async () => {
    await expect(submitPartnerApplication({ ...valid, consent: undefined }, meta)).rejects.toBeInstanceOf(ZodError);
    await expect(submitPartnerApplication({ ...valid, email: "not-an-email" }, meta)).rejects.toBeInstanceOf(ZodError);
    await expect(submitPartnerApplication({ ...valid, kind: "reseller" }, meta)).rejects.toBeInstanceOf(ZodError);
    expect(await listPartnerApplications()).toHaveLength(0);
  });

  it("drops a submission whose honeypot is filled, without telling the sender", async () => {
    await expect(submitPartnerApplication({ ...valid, fax: "123" }, meta)).resolves.toEqual({ id: null });
    expect(await listPartnerApplications()).toHaveLength(0);
  });

  it("limits applications per address", async () => {
    for (let i = 0; i < PARTNER_RATE.limit; i++) await submitPartnerApplication(valid, meta);
    await expect(submitPartnerApplication(valid, meta)).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await expect(submitPartnerApplication(valid, { ip: "203.0.113.8" })).resolves.toMatchObject({ id: expect.any(String) });
  });

  it("records status changes in the audit log", async () => {
    const { id } = await submitPartnerApplication(valid, meta);
    await setPartnerApplicationStatus(adminId, id!, "contacted");
    const [row] = await listPartnerApplications();
    expect(row?.status).toBe("contacted");
    const logs = await withPlatform((tx) => tx.select().from(auditLogs).where(eq(auditLogs.entityId, id!)));
    expect(logs.map((l) => l.action)).toContain("admin.partner_status");
    await expect(setPartnerApplicationStatus(adminId, id!, "maybe")).rejects.toBeInstanceOf(ZodError);
  });

  it("deletes only declined applications after the retention period", async () => {
    const old = new Date(Date.now() - 400 * 86_400_000);
    const a = (await submitPartnerApplication(valid, meta)).id!;
    const b = (await submitPartnerApplication(valid, meta)).id!;
    await withPlatform(async (tx) => {
      await tx.update(partnerApplications).set({ status: "declined", updatedAt: old }).where(eq(partnerApplications.id, a));
      await tx.update(partnerApplications).set({ status: "new", updatedAt: old }).where(eq(partnerApplications.id, b));
    });
    const r = await runRetentionCleanup();
    expect(r.partnerApplications).toBe(1);
    expect((await listPartnerApplications()).map((p) => p.id)).toEqual([b]);
  });
});
