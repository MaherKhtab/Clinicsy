import { lt, sql } from "drizzle-orm";
import { rowsOf } from "./db/migrate";
import { rateLimits } from "./db/schema";
import { hashToken } from "./crypto";

/**
 * Fixed-window rate limiter backed by Postgres (P1-1): shared by every app instance and atomic
 * (single upsert in rate_limit_hit). Keys are HMAC-hashed, so IPs / e-mails are never stored.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<{ ok: boolean; retryAfterMs: number }> {
  const { withAnon } = await import("./db/tenant");
  const row = await withAnon(async (tx) =>
    rowsOf<{ hits: number; reset_at: string | Date }>(
      await tx.execute(sql`SELECT * FROM rate_limit_hit(${hashToken(`rl:${key}`)}, ${Math.max(1000, Math.floor(windowMs))})`),
    )[0]);
  const hits = Number(row?.hits ?? 1);
  const resetAt = row ? new Date(row.reset_at).getTime() : Date.now() + windowMs;
  return hits > limit ? { ok: false, retryAfterMs: Math.max(0, resetAt - Date.now()) } : { ok: true, retryAfterMs: 0 };
}

/** Tests only: clear all counters. */
export async function resetRateLimits() {
  const { withPlatform } = await import("./db/tenant");
  await withPlatform((tx) => tx.delete(rateLimits));
}

/** Maintenance: drop expired windows. */
export async function purgeExpiredRateLimits(now = new Date()) {
  const { withPlatform } = await import("./db/tenant");
  return withPlatform(async (tx) => (await tx.delete(rateLimits).where(lt(rateLimits.resetAt, now)).returning({ k: rateLimits.key })).length);
}
