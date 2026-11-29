import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { withAnon, withPlatform } from "@/lib/db/tenant";
import { rateLimits } from "@/lib/db/schema";
import { pgErrorCode } from "@/lib/errors";
import { purgeExpiredRateLimits, rateLimit, resetRateLimits } from "@/lib/rate-limit";

useTestDatabase();

describe("P1-1 shared rate limiter (Postgres)", () => {
  it("allows up to the limit, then blocks with a retry-after", async () => {
    await resetRateLimits();
    for (let i = 0; i < 3; i++) expect((await rateLimit("login:1.2.3.4", 3, 60_000)).ok).toBe(true);
    const blocked = await rateLimit("login:1.2.3.4", 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    expect((await rateLimit("login:5.6.7.8", 3, 60_000)).ok).toBe(true); // keys are independent
  });

  it("is atomic under concurrent hits", async () => {
    await resetRateLimits();
    const results = await Promise.all(Array.from({ length: 10 }, () => rateLimit("burst", 4, 60_000)));
    expect(results.filter((r) => r.ok)).toHaveLength(4);
  });

  it("resets after the window and purges expired rows", async () => {
    await resetRateLimits();
    await rateLimit("short", 1, 1000);
    expect((await rateLimit("short", 1, 1000)).ok).toBe(false);
    await new Promise((r) => setTimeout(r, 1100));
    expect((await rateLimit("short", 1, 1000)).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 1100));
    expect(await purgeExpiredRateLimits()).toBeGreaterThanOrEqual(1);
  });

  it("stores only hashed keys and is not readable by the tenant role", async () => {
    await resetRateLimits();
    await rateLimit("signin:email:maria@example.test", 5, 60_000);
    const keys = await withPlatform((tx) => tx.select({ k: rateLimits.key }).from(rateLimits));
    expect(keys[0]!.k).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(keys)).not.toContain("maria");
    const err = await withAnon((tx) => tx.execute(sql`SELECT * FROM rate_limits`)).then(() => null, (e) => e);
    expect(pgErrorCode(err)).toBe("42501");
  });
});
