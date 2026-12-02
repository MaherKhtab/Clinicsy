import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { ZodError } from "zod";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withAnon, withPlatform } from "@/lib/db/tenant";
import { auditLogs, contactMessages } from "@/lib/db/schema";
import { resetRateLimits } from "@/lib/rate-limit";
import { CONTACT_RATE, listContactMessages, setContactMessageStatus, submitContactMessage } from "@/modules/contact/service";
import { runRetentionCleanup } from "@/modules/maintenance/service";

useTestDatabase();

const valid = { fullName: "Lina Example", email: "Lina@Clinic.example", clinic: "Example Dental", topic: "sales", message: "Does Clinicsy work for a practice with two doctors?", locale: "de", consent: true };
const meta = { ip: "198.51.100.4" };
let userId = "";

beforeAll(async () => {
  userId = (await seedDemoClinic()).userId;
});
beforeEach(async () => {
  await resetRateLimits();
  await withPlatform((tx) => tx.delete(contactMessages));
});

describe("contact messages (/contact)", () => {
  it("saves a message, and links the account only when the server passes one", async () => {
    await submitContactMessage(valid, meta);
    await submitContactMessage({ ...valid, userId: "ignored-from-form" }, { ...meta, userId });
    const rows = await listContactMessages();
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.email === "lina@clinic.example" && r.topic === "sales")).toBe(true);
    expect(rows.map((r) => r.userId).sort()).toEqual([null, userId].sort());
  });

  it("does not let the public role read the table", async () => {
    await expect(withAnon((tx) => tx.select().from(contactMessages))).rejects.toThrow();
  });

  it("rejects a too-short message, an unknown topic and missing consent", async () => {
    await expect(submitContactMessage({ ...valid, message: "hi" }, meta)).rejects.toBeInstanceOf(ZodError);
    await expect(submitContactMessage({ ...valid, topic: "jobs" }, meta)).rejects.toBeInstanceOf(ZodError);
    await expect(submitContactMessage({ ...valid, consent: false }, meta)).rejects.toBeInstanceOf(ZodError);
    expect(await listContactMessages()).toHaveLength(0);
  });

  it("drops honeypot submissions and limits messages per address", async () => {
    await expect(submitContactMessage({ ...valid, fax: "x" }, meta)).resolves.toEqual({ id: null });
    await resetRateLimits();
    for (let i = 0; i < CONTACT_RATE.limit; i++) await submitContactMessage(valid, meta);
    await expect(submitContactMessage(valid, meta)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("audits status changes and deletes old answered messages only", async () => {
    const a = (await submitContactMessage(valid, meta)).id!;
    const b = (await submitContactMessage(valid, meta)).id!;
    await setContactMessageStatus(userId, a, "answered");
    const logs = await withPlatform((tx) => tx.select().from(auditLogs).where(eq(auditLogs.entityId, a)));
    expect(logs.map((l) => l.action)).toContain("admin.contact_status");

    const old = new Date(Date.now() - 400 * 86_400_000);
    await withPlatform((tx) => tx.update(contactMessages).set({ updatedAt: old }));
    const r = await runRetentionCleanup();
    expect(r.contactMessages).toBe(1);
    expect((await listContactMessages()).map((m) => m.id)).toEqual([b]);
  });

  it("stores integration and consultation requests with their own fields, and filters by topic", async () => {
    await submitContactMessage({ ...valid, topic: "integration", software: "Practice system X", teamSize: "2-5" }, meta);
    await submitContactMessage({ ...valid, topic: "consultation", teamSize: "2-5", callTime: "morning", software: "ignored" }, meta);
    await submitContactMessage(valid, meta);
    const [integration] = await listContactMessages(100, "integration");
    expect(integration).toMatchObject({ software: "Practice system X", teamSize: null, callTime: null });
    const [consultation] = await listContactMessages(100, "consultation");
    expect(consultation).toMatchObject({ software: null, teamSize: "2-5", callTime: "morning" });
    expect(await listContactMessages()).toHaveLength(3);
  });

  it("requires the system for integration and team size and time for a consultation", async () => {
    await expect(submitContactMessage({ ...valid, topic: "integration" }, meta)).rejects.toBeInstanceOf(ZodError);
    await expect(submitContactMessage({ ...valid, topic: "consultation", teamSize: "1" }, meta)).rejects.toBeInstanceOf(ZodError);
    await expect(submitContactMessage({ ...valid, topic: "consultation", teamSize: "99", callTime: "morning" }, meta)).rejects.toBeInstanceOf(ZodError);
    expect(await listContactMessages()).toHaveLength(0);
  });

  it("reports every missing answer at once, and doesn't count rejected forms against the limit", async () => {
    const err = await submitContactMessage({ ...valid, topic: "consultation", consent: false }, meta).catch((e) => e);
    expect(err).toBeInstanceOf(ZodError);
    expect((err as ZodError).issues.map((i) => i.path.join(".")).sort()).toEqual(["callTime", "consent", "teamSize"]);
    for (let i = 0; i < CONTACT_RATE.limit + 2; i++) await submitContactMessage({ ...valid, message: "hi" }, meta).catch(() => null);
    await expect(submitContactMessage(valid, meta)).resolves.toMatchObject({ id: expect.any(String) });
    await expect(submitContactMessage(null, meta)).rejects.toBeInstanceOf(ZodError);
  });
});
