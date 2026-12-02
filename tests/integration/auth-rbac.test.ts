import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic, nextWeekday } from "../helpers/fixtures";
import { withPlatform } from "@/lib/db/tenant";
import { notificationJobs } from "@/lib/db/schema";
import { resetRateLimits } from "@/lib/rate-limit";
import { zonedToUtc } from "@/lib/time";
import { requestPasswordReset, resendVerification, resetPassword, resolveSession, signIn, signUp, verifyEmail } from "@/modules/auth/service";
import { acceptInvitation, getInvitation, inviteStaff } from "@/modules/memberships/service";
import { loadClinicContext } from "@/modules/rbac/context";
import { bookByStaff, listAppointments } from "@/modules/appointments/service";
import { getBillingOverview } from "@/modules/billing/service";
import { createDoctor } from "@/modules/doctors/service";

useTestDatabase();
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let C: Seed;

/** Pull the one-time URL out of the queued (not yet sent) e-mail. */
async function lastUrl(kind: string, email: string) {
  const rows = await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.recipientEmail, email)));
  const job = rows.filter((r) => r.kind === kind).at(-1);
  return String(job?.payload.url ?? "");
}

beforeAll(async () => {
  C = await seedDemoClinic();
});

describe("authentication", () => {
  it("signs in with the right password only, without revealing which part was wrong", async () => {
    await resetRateLimits();
    const ok = await signIn({ email: C.email, password: C.password });
    expect((await resolveSession(ok.token))?.id).toBe(C.userId);
    await expect(signIn({ email: C.email, password: "Wrong-password-1" })).rejects.toMatchObject({ code: "UNAUTHENTICATED", message: "invalid_credentials" });
    await expect(signIn({ email: "nobody@example.test", password: "Wrong-password-1" })).rejects.toMatchObject({ code: "UNAUTHENTICATED", message: "invalid_credentials" });
  });

  it("rate-limits brute force per account", async () => {
    await resetRateLimits();
    for (let i = 0; i < 8; i++) await signIn({ email: C.email, password: "Wrong-password-1" }).catch(() => {});
    await expect(signIn({ email: C.email, password: C.password })).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await resetRateLimits();
  });

  it("rejects duplicate e-mails and weak passwords", async () => {
    await expect(signUp({ fullName: "X Y", email: C.email.toUpperCase(), password: "Strong-pass-1" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(signUp({ fullName: "X Y", email: "weak@example.test", password: "short" })).rejects.toThrow();
  });

  it("verifies e-mail with a single-use token; resend issues a fresh one", async () => {
    await resetRateLimits();
    const email = `fresh-${Date.now()}@example.test`;
    const { userId } = await signUp({ fullName: "Fresh User", email, password: "Strong-pass-12" });
    const first = new URL(await lastUrl("email_verification", email)).searchParams.get("token")!;
    await resendVerification(userId);
    const second = new URL(await lastUrl("email_verification", email)).searchParams.get("token")!;
    expect(second).not.toBe(first);
    await verifyEmail(second);
    await expect(verifyEmail(second)).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    await resendVerification(userId); // already verified: no new mail
    expect(new URL(await lastUrl("email_verification", email)).searchParams.get("token")).toBe(second);
  });

  it("password reset: no enumeration, single use, kills existing sessions", async () => {
    await resetRateLimits();
    const session = await signIn({ email: C.email, password: C.password });
    await expect(requestPasswordReset({ email: "ghost@example.test" })).resolves.toBeUndefined();
    await requestPasswordReset({ email: C.email });
    const token = new URL(await lastUrl("password_reset", C.email)).searchParams.get("token")!;
    await resetPassword({ token, password: "Brand-new-pass-2" });
    expect(await resolveSession(session.token)).toBeNull();
    await expect(resetPassword({ token, password: "Another-pass-3" })).rejects.toMatchObject({ code: "INVALID_TOKEN" });
    await expect(signIn({ email: C.email, password: C.password })).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await signIn({ email: C.email, password: "Brand-new-pass-2" });
    C.password = "Brand-new-pass-2";
  });
});

describe("invitations & RBAC", () => {
  it("receptionist: can book, cannot manage billing", async () => {
    const { token } = await inviteStaff(C.ctx, { email: "rec@example.test", roleKey: "receptionist", locale: "de" });
    expect((await getInvitation(token))?.roleKey).toBe("receptionist");
    const { userId } = await acceptInvitation(token, { newAccount: { fullName: "Rita Rec", password: "Reception-pass-1" } });
    expect(await getInvitation(token)).toBeNull(); // single use
    const ctx = await loadClinicContext(userId, C.slug);
    expect(ctx.roleKey).toBe("receptionist");
    await expect(getBillingOverview(ctx)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(createDoctor(ctx, { displayName: "Nope" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("owner role cannot be granted by invitation", async () => {
    await expect(inviteStaff(C.ctx, { email: "boss@example.test", roleKey: "owner" })).rejects.toThrow();
  });

  it("doctor role only sees own appointments", async () => {
    const { token } = await inviteStaff(C.ctx, { email: "doc@example.test", roleKey: "doctor", doctorId: C.doctor.id });
    const { userId } = await acceptInvitation(token, { newAccount: { fullName: "Doc A", password: "Doctor-pass-12" } });
    const docCtx = await loadClinicContext(userId, C.slug);
    const date = nextWeekday(4);
    const p = { fullName: "Pat One", email: "p1@example.test", preferredLocale: "de" as const, consentMarketing: false };
    await bookByStaff(C.ctx, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor.id, startsAt: zonedToUtc(date, "09:00", "Europe/Berlin"), patient: p });
    await bookByStaff(C.ctx, { branchId: C.branch.id, serviceId: C.service.id, doctorId: C.doctor2.id, startsAt: zonedToUtc(date, "09:00", "Europe/Berlin"), patient: { ...p, email: "p2@example.test" } });
    const range = { from: zonedToUtc(date, "00:00", "Europe/Berlin"), to: zonedToUtc(date, "23:59", "Europe/Berlin") };
    expect((await listAppointments(C.ctx, range)).length).toBe(2);
    const mine = await listAppointments(docCtx, range);
    expect(mine.length).toBe(1);
    expect(mine[0]!.doctorId).toBe(C.doctor.id);
  });

  it("an invitation for one e-mail cannot be accepted by another signed-in user", async () => {
    const { token } = await inviteStaff(C.ctx, { email: "target@example.test", roleKey: "receptionist" });
    await expect(acceptInvitation(token, { userId: C.userId, userEmail: C.email })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
