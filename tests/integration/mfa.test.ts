import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withPlatform } from "@/lib/db/tenant";
import { users } from "@/lib/db/schema";
import { resetRateLimits } from "@/lib/rate-limit";
import { totp, timeStep, STEP_SECONDS } from "@/lib/totp";
import { resolveSession, signIn } from "@/modules/auth/service";
import { completeMfaLogin, confirmMfaEnrollment, disableMfa, getMfaStatus, resolvePendingSession, startMfaEnrollment } from "@/modules/auth/mfa";
import { assertPlatformAdmin } from "@/modules/admin/service";

useTestDatabase();
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let C: Seed;
let secret = "";
let recovery: string[] = [];

/** A code for a future step (never replays the step consumed by a previous assertion). */
const codeAt = (stepOffset: number) => totp(secret, (timeStep() + stepOffset) * STEP_SECONDS * 1000);
/** A code for an absolute step. Replays must reuse the exact step, not "now + n": the clock may have ticked meanwhile. */
const codeForStep = (step: number) => totp(secret, step * STEP_SECONDS * 1000);
let usedStep = 0;

beforeAll(async () => {
  C = await seedDemoClinic();
  await resetRateLimits();
});

describe("P2-1 TOTP two-factor authentication", () => {
  it("enrols only after proving possession, stores the secret encrypted", async () => {
    const s = await startMfaEnrollment(C.userId);
    secret = s.secret;
    expect(s.uri).toContain(`secret=${secret}`);
    const [row] = await withPlatform((tx) => tx.select().from(users).where(eq(users.id, C.userId)));
    expect(row!.mfaSecretEnc).toMatch(/^v1\./);
    expect(row!.mfaSecretEnc).not.toContain(secret);
    expect((await getMfaStatus(C.userId)).enabled).toBe(false);
    await expect(confirmMfaEnrollment(C.userId, "000000")).rejects.toMatchObject({ message: "invalid_code" });
    const r = await confirmMfaEnrollment(C.userId, codeAt(0));
    recovery = r.recoveryCodes;
    expect(recovery).toHaveLength(10);
    expect(await getMfaStatus(C.userId)).toEqual({ enabled: true, recoveryCodesLeft: 10 });
  });

  it("password login yields a PENDING session that grants nothing until the code", async () => {
    await resetRateLimits();
    const login = await signIn({ email: C.email, password: C.password });
    expect(login.mfaRequired).toBe(true);
    expect(await resolveSession(login.token)).toBeNull(); // not signed in yet
    expect(await resolvePendingSession(login.token)).toMatchObject({ userId: C.userId });
    await expect(completeMfaLogin(login.token, "123456")).rejects.toMatchObject({ message: "invalid_code" });
    usedStep = timeStep() + 1;
    await completeMfaLogin(login.token, codeForStep(usedStep));
    expect((await resolveSession(login.token))?.id).toBe(C.userId);
    expect(await resolvePendingSession(login.token)).toBeNull();
  });

  it("rejects replay of an already used code (same or earlier step)", async () => {
    await resetRateLimits();
    const login = await signIn({ email: C.email, password: C.password });
    await expect(completeMfaLogin(login.token, codeForStep(usedStep))).rejects.toMatchObject({ message: "invalid_code" }); // the step consumed above
    await expect(completeMfaLogin(login.token, codeForStep(usedStep - 1))).rejects.toMatchObject({ message: "invalid_code" }); // older step
  });

  it("recovery codes work exactly once", async () => {
    await resetRateLimits();
    const a = await signIn({ email: C.email, password: C.password });
    await completeMfaLogin(a.token, recovery[0]!.toUpperCase()); // case/format-insensitive
    expect((await getMfaStatus(C.userId)).recoveryCodesLeft).toBe(9);
    const b = await signIn({ email: C.email, password: C.password });
    await expect(completeMfaLogin(b.token, recovery[0]!)).rejects.toMatchObject({ message: "invalid_code" });
  });

  it("brute force on codes is rate-limited", async () => {
    await resetRateLimits();
    const login = await signIn({ email: C.email, password: C.password });
    for (let i = 0; i < 5; i++) await completeMfaLogin(login.token, "000000").catch(() => {});
    await expect(completeMfaLogin(login.token, "111111")).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("platform admin access requires MFA", () => {
    expect(() => assertPlatformAdmin({ id: "u", isPlatformAdmin: true, mfaEnabledAt: null })).toThrow(/mfa_required/);
    expect(() => assertPlatformAdmin({ id: "u", isPlatformAdmin: true, mfaEnabledAt: new Date() })).not.toThrow();
    expect(() => assertPlatformAdmin({ id: "u", isPlatformAdmin: false, mfaEnabledAt: new Date() })).toThrow(/platform_admin_only/);
  });

  it("disabling requires a valid second factor", async () => {
    await resetRateLimits();
    await expect(disableMfa(C.userId, "000000")).rejects.toMatchObject({ message: "invalid_code" });
    await disableMfa(C.userId, recovery[1]!);
    expect(await getMfaStatus(C.userId)).toEqual({ enabled: false, recoveryCodesLeft: 0 });
    await resetRateLimits();
    const login = await signIn({ email: C.email, password: C.password });
    expect(login.mfaRequired).toBe(false);
  });
});
