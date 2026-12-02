import { describe, expect, it } from "vitest";
import {
  base32Decode, base32Encode, decryptSecret, encryptSecret, generateRecoveryCodes, generateSecret, hotp, otpauthUri, totp, verifyTotp,
} from "@/lib/totp";

// RFC 6238 Appendix B (SHA1) secret "12345678901234567890"; 8-digit vectors, we check the last 6 digits.
const RFC_SECRET = Buffer.from("12345678901234567890");
const RFC_B32 = base32Encode(RFC_SECRET);

describe("P2-1 TOTP primitives", () => {
  it("base32 round-trips and matches RFC 4648", () => {
    expect(base32Encode(Buffer.from("foobar"))).toBe("MZXW6YTBOI");
    expect(base32Decode("MZXW6YTBOI").toString()).toBe("foobar");
    expect(base32Decode(base32Encode(RFC_SECRET))).toEqual(RFC_SECRET);
  });

  it("matches RFC 6238 test vectors", () => {
    expect(hotp(RFC_SECRET, Math.floor(59 / 30), 8)).toBe("94287082");
    expect(hotp(RFC_SECRET, Math.floor(1111111109 / 30), 8)).toBe("07081804");
    expect(hotp(RFC_SECRET, Math.floor(1234567890 / 30), 8)).toBe("89005924");
    expect(totp(RFC_B32, 59_000)).toBe("287082");
  });

  it("accepts ±1 step of drift, rejects others, and blocks replays", () => {
    const now = 1_700_000_000_000;
    const code = totp(RFC_B32, now);
    const step = verifyTotp(RFC_B32, code, { nowMs: now });
    expect(step).not.toBeNull();
    expect(verifyTotp(RFC_B32, code, { nowMs: now + 30_000 })).toBe(step); // next step still OK (drift)
    expect(verifyTotp(RFC_B32, code, { nowMs: now + 90_000 })).toBeNull(); // too old
    expect(verifyTotp(RFC_B32, code, { nowMs: now, afterStep: step })).toBeNull(); // replay
    expect(verifyTotp(RFC_B32, "12345", { nowMs: now })).toBeNull();
    expect(verifyTotp(RFC_B32, "abcdef", { nowMs: now })).toBeNull();
  });

  it("encrypts secrets at rest (authenticated) and builds a standard otpauth URI", () => {
    const s = generateSecret();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    const enc = encryptSecret(s);
    expect(enc).not.toContain(s);
    expect(decryptSecret(enc)).toBe(s);
    const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "BB" : "AA");
    expect(() => decryptSecret(tampered)).toThrow();
    expect(otpauthUri(s, "a@b.de")).toMatch(/^otpauth:\/\/totp\/Clinicsy%3Aa%40b\.de\?secret=[A-Z2-7]+&issuer=Clinicsy/);
  });

  it("generates distinct recovery codes", () => {
    const codes = generateRecoveryCodes();
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
  });
});
