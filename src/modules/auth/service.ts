import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { withAnon, withPlatform, withUser } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";
import { sessions, users, userTokens } from "@/lib/db/schema";
import { DUMMY_PASSWORD_HASH, generateToken, hashPassword, hashToken, verifyPassword } from "@/lib/crypto";
import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { enqueueNotification } from "@/modules/notifications/queue";
import { resetRequestSchema, resetSchema, signInSchema, signUpSchema } from "./validation";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 48 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

async function limitOrThrow(key: string, limit: number, windowMs: number) {
  if (!(await rateLimit(key, limit, windowMs)).ok) throw new AppError("RATE_LIMITED", "Too many attempts");
}

async function findUserByEmail(email: string) {
  return withAnon(async (tx) => {
    const res = await tx.execute(sql`SELECT * FROM auth_find_user_by_email(${email})`);
    return rowsOf<{ id: string; password_hash: string; email_verified_at: string | null; mfa_enabled: boolean }>(res)[0];
  });
}

export async function signUp(input: unknown, meta: { ip?: string } = {}) {
  const data = signUpSchema.parse(input);
  await limitOrThrow(`signup:${meta.ip ?? "?"}`, 10, 60 * 60 * 1000);
  const existing = await findUserByEmail(data.email);
  if (existing) throw new AppError("CONFLICT", "email_taken");

  const userId = randomUUID();
  const passwordHash = await hashPassword(data.password);
  await withUser(userId, async (tx) => {
    await tx.insert(users).values({
      id: userId, email: data.email, fullName: data.fullName, passwordHash, locale: data.locale,
    });
  });
  await issueEmailVerification(userId, data.email, data.locale);
  logger.info("auth.signup", { userId });
  return { userId };
}

export async function issueEmailVerification(userId: string, email: string, locale: "ar" | "de" | "en") {
  const token = generateToken();
  await withUser(userId, (tx) =>
    tx.insert(userTokens).values({
      userId, purpose: "verify_email", tokenHash: hashToken(token), expiresAt: new Date(Date.now() + VERIFY_TTL_MS),
    }),
  );
  await withPlatform((tx) =>
    enqueueNotification(tx, {
      clinicId: null, kind: "email_verification", recipientEmail: email, locale,
      payload: { url: `${env().APP_URL}/verify-email?token=${token}` },
      dedupeKey: `verify:${userId}:${hashToken(token).slice(0, 16)}`,
    }),
  );
}

/** Resend the confirmation link (rate-limited; no-op when already verified). */
export async function resendVerification(userId: string) {
  await limitOrThrow(`verify-resend:${userId}`, 3, 60 * 60 * 1000);
  const u = await withUser(userId, async (tx) => (await tx.select({ email: users.email, locale: users.locale, v: users.emailVerifiedAt }).from(users).where(eq(users.id, userId)))[0]);
  if (!u || u.v) return;
  await issueEmailVerification(userId, u.email, u.locale as "ar" | "de" | "en");
}

export async function signIn(input: unknown, meta: { ip?: string; userAgent?: string } = {}) {
  const data = signInSchema.parse(input);
  await limitOrThrow(`signin:ip:${meta.ip ?? "?"}`, 30, 15 * 60 * 1000);
  await limitOrThrow(`signin:email:${data.email}`, 8, 15 * 60 * 1000);
  const user = await findUserByEmail(data.email);
  // Always run the KDF so response time does not reveal whether the account exists.
  const ok = await verifyPassword(data.password, user?.password_hash ?? DUMMY_PASSWORD_HASH);
  if (!user || !ok) throw new AppError("UNAUTHENTICATED", "invalid_credentials");
  // With MFA the session starts PENDING: it authorises nothing until the second factor is given.
  const mfaRequired = Boolean(user.mfa_enabled);
  const token = await createSession(user.id, meta.userAgent, { mfaPending: mfaRequired });
  logger.info("auth.signin", { userId: user.id });
  return { userId: user.id, token, mfaRequired };
}

export async function createSession(userId: string, userAgent?: string, opts: { mfaPending?: boolean } = {}) {
  const token = generateToken();
  await withUser(userId, (tx) =>
    tx.insert(sessions).values({
      userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + SESSION_TTL_MS), mfaPending: opts.mfaPending ?? false,
      userAgent: userAgent?.slice(0, 300) ?? null,
    }),
  );
  return token;
}

export async function resolveSession(token: string) {
  const hash = hashToken(token);
  const row = await withAnon(async (tx) => {
    const res = await tx.execute(sql`SELECT * FROM auth_resolve_session(${hash})`);
    return rowsOf<{ session_id: string; user_id: string; mfa_pending: boolean }>(res)[0];
  });
  if (!row || row.mfa_pending) return null; // pending second factor = not signed in
  return withUser(row.user_id, async (tx) => {
    const [u] = await tx
      .select({
        id: users.id, email: users.email, fullName: users.fullName, locale: users.locale,
        emailVerifiedAt: users.emailVerifiedAt, isPlatformAdmin: users.isPlatformAdmin, mfaEnabledAt: users.mfaEnabledAt,
      })
      .from(users).where(eq(users.id, row.user_id)).limit(1);
    return u ? { ...u, sessionId: row.session_id } : null;
  });
}

export async function revokeSession(token: string) {
  const user = await resolveSession(token);
  if (!user) return;
  await withUser(user.id, (tx) => tx.delete(sessions).where(eq(sessions.tokenHash, hashToken(token))));
}

async function consumeUserToken(token: string, purpose: "verify_email" | "reset_password") {
  const hash = hashToken(token);
  const row = await withAnon(async (tx) => {
    const res = await tx.execute(sql`SELECT * FROM auth_resolve_user_token(${hash}, ${purpose})`);
    return rowsOf<{ token_id: string; user_id: string }>(res)[0];
  });
  if (!row) throw new AppError("INVALID_TOKEN", "invalid_or_expired_token");
  return row;
}

export async function verifyEmail(token: string) {
  const row = await consumeUserToken(token, "verify_email");
  await withUser(row.user_id, async (tx) => {
    const res = await tx.update(userTokens).set({ usedAt: new Date() })
      .where(and(eq(userTokens.id, row.token_id), isNull(userTokens.usedAt))).returning({ id: userTokens.id });
    if (res.length === 0) throw new AppError("INVALID_TOKEN", "invalid_or_expired_token");
    await tx.update(users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, row.user_id));
  });
  return { userId: row.user_id };
}

/** Always succeeds from the caller's perspective (no account enumeration). */
export async function requestPasswordReset(input: unknown, meta: { ip?: string } = {}) {
  const { email } = resetRequestSchema.parse(input);
  await limitOrThrow(`reset:${meta.ip ?? "?"}`, 10, 60 * 60 * 1000);
  const user = await findUserByEmail(email);
  if (!user) return;
  const token = generateToken();
  const locale = await withUser(user.id, async (tx) => {
    await tx.insert(userTokens).values({
      userId: user.id, purpose: "reset_password", tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS),
    });
    const [u] = await tx.select({ locale: users.locale }).from(users).where(eq(users.id, user.id));
    return (u?.locale ?? "en") as "ar" | "de" | "en";
  });
  await withPlatform((tx) =>
    enqueueNotification(tx, {
      clinicId: null, kind: "password_reset", recipientEmail: email, locale,
      payload: { url: `${env().APP_URL}/reset-password?token=${token}` },
      dedupeKey: `reset:${user.id}:${hashToken(token).slice(0, 16)}`,
    }),
  );
}

export async function resetPassword(input: unknown) {
  const data = resetSchema.parse(input);
  const row = await consumeUserToken(data.token, "reset_password");
  const passwordHash = await hashPassword(data.password);
  await withUser(row.user_id, async (tx) => {
    const res = await tx.update(userTokens).set({ usedAt: new Date() })
      .where(and(eq(userTokens.id, row.token_id), isNull(userTokens.usedAt))).returning({ id: userTokens.id });
    if (res.length === 0) throw new AppError("INVALID_TOKEN", "invalid_or_expired_token");
    await tx.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, row.user_id));
    // Invalidate every existing session after a password change.
    await tx.delete(sessions).where(eq(sessions.userId, row.user_id));
  });
  logger.info("auth.password_reset", { userId: row.user_id });
}
