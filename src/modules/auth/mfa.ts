import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { withAnon, withUser } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";
import { sessions, users } from "@/lib/db/schema";
import { hashToken } from "@/lib/crypto";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { decryptSecret, encryptSecret, generateRecoveryCodes, generateSecret, otpauthUri, verifyTotp } from "@/lib/totp";

const codeSchema = z.string().trim().toLowerCase().max(20);
const normalizeRecovery = (c: string) => c.replace(/[^a-z0-9]/g, "");
const recoveryHash = (c: string) => hashToken(`mfa-recovery:${normalizeRecovery(c)}`);

async function limit(userId: string) {
  if (!(await rateLimit(`mfa:${userId}`, 5, 15 * 60_000)).ok) throw new AppError("RATE_LIMITED", "too_many_codes");
}

async function loadMfa(userId: string) {
  return withUser(userId, async (tx) => {
    const [u] = await tx.select({
      email: users.email, enc: users.mfaSecretEnc, enabledAt: users.mfaEnabledAt, lastStep: users.mfaLastStep, recovery: users.mfaRecoveryHashes,
    }).from(users).where(eq(users.id, userId));
    if (!u) throw new AppError("NOT_FOUND", "user");
    return u;
  });
}

export async function getMfaStatus(userId: string) {
  const u = await loadMfa(userId);
  return { enabled: Boolean(u.enabledAt), recoveryCodesLeft: u.recovery.length };
}

/** Step 1: create (or replace) a not-yet-active secret. Returned once so the user can add it to an app. */
export async function startMfaEnrollment(userId: string) {
  const u = await loadMfa(userId);
  if (u.enabledAt) throw new AppError("CONFLICT", "mfa_already_enabled");
  const secret = generateSecret();
  await withUser(userId, (tx) => tx.update(users).set({ mfaSecretEnc: encryptSecret(secret), mfaLastStep: null }).where(eq(users.id, userId)));
  return { secret, uri: otpauthUri(secret, u.email) };
}

/** Step 2: prove possession with a valid code → MFA on; recovery codes are returned ONCE (stored hashed). */
export async function confirmMfaEnrollment(userId: string, codeInput: string) {
  await limit(userId);
  const code = codeSchema.parse(codeInput);
  const u = await loadMfa(userId);
  if (u.enabledAt) throw new AppError("CONFLICT", "mfa_already_enabled");
  if (!u.enc) throw new AppError("CONFLICT", "mfa_not_started");
  const step = verifyTotp(decryptSecret(u.enc), code);
  if (step === null) throw new AppError("INVALID_TOKEN", "invalid_code");
  const codes = generateRecoveryCodes();
  await withUser(userId, (tx) => tx.update(users).set({
    mfaEnabledAt: new Date(), mfaLastStep: step, mfaRecoveryHashes: codes.map(recoveryHash), updatedAt: new Date(),
  }).where(eq(users.id, userId)));
  logger.info("auth.mfa_enabled", { userId });
  return { recoveryCodes: codes };
}

/**
 * Checks a TOTP code (with replay protection) or consumes a recovery code. Updates state atomically:
 * the conditional UPDATE only succeeds if nobody consumed the same step / recovery code concurrently.
 */
async function consumeSecondFactor(userId: string, codeInput: string): Promise<"totp" | "recovery"> {
  await limit(userId);
  const code = codeSchema.parse(codeInput);
  const u = await loadMfa(userId);
  if (!u.enabledAt || !u.enc) throw new AppError("CONFLICT", "mfa_not_enabled");
  if (/^\d{6}$/.test(code)) {
    const step = verifyTotp(decryptSecret(u.enc), code, { afterStep: u.lastStep });
    if (step === null) throw new AppError("INVALID_TOKEN", "invalid_code");
    const res = await withUser(userId, (tx) => tx.update(users).set({ mfaLastStep: step })
      .where(and(eq(users.id, userId), sql`coalesce(${users.mfaLastStep}, -1) < ${step}`)).returning({ id: users.id }));
    if (!res.length) throw new AppError("INVALID_TOKEN", "invalid_code");
    return "totp";
  }
  const h = recoveryHash(code);
  if (!u.recovery.includes(h)) throw new AppError("INVALID_TOKEN", "invalid_code");
  const res = await withUser(userId, (tx) => tx.update(users).set({ mfaRecoveryHashes: sql`array_remove(${users.mfaRecoveryHashes}, ${h})` })
    .where(and(eq(users.id, userId), sql`${h} = ANY(${users.mfaRecoveryHashes})`)).returning({ id: users.id }));
  if (!res.length) throw new AppError("INVALID_TOKEN", "invalid_code");
  logger.warn("auth.mfa_recovery_code_used", { userId });
  return "recovery";
}

/** Disabling requires a current second factor (a stolen session alone cannot turn MFA off). */
export async function disableMfa(userId: string, code: string) {
  await consumeSecondFactor(userId, code);
  await withUser(userId, (tx) => tx.update(users).set({
    mfaEnabledAt: null, mfaSecretEnc: null, mfaLastStep: null, mfaRecoveryHashes: [], updatedAt: new Date(),
  }).where(eq(users.id, userId)));
  logger.info("auth.mfa_disabled", { userId });
}

/** Resolve a session whose password step passed but whose second factor is pending. */
export async function resolvePendingSession(token: string) {
  const row = await withAnon(async (tx) =>
    rowsOf<{ session_id: string; user_id: string; mfa_pending: boolean }>(await tx.execute(sql`SELECT * FROM auth_resolve_session(${hashToken(token)})`))[0]);
  return row?.mfa_pending ? { sessionId: row.session_id, userId: row.user_id } : null;
}

/** Completes login: the pending session becomes a full session. */
export async function completeMfaLogin(token: string, code: string) {
  const pending = await resolvePendingSession(token);
  if (!pending) throw new AppError("UNAUTHENTICATED", "no_pending_login");
  await consumeSecondFactor(pending.userId, code);
  await withUser(pending.userId, (tx) => tx.update(sessions).set({ mfaPending: false }).where(eq(sessions.id, pending.sessionId)));
  logger.info("auth.signin_mfa", { userId: pending.userId });
  return { userId: pending.userId };
}
