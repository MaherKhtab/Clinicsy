import { describe, expect, it } from "vitest";
import { generateToken, hashPassword, hashToken, verifyPassword, DUMMY_PASSWORD_HASH } from "@/lib/crypto";
import { maskEmail, redact } from "@/lib/logger";
import { renderEmail } from "@/modules/notifications/templates";
import { backoffMs } from "@/modules/notifications/worker";
import { formToObject } from "@/lib/action";

describe("password hashing", () => {
  it("verifies correct and rejects wrong passwords", async () => {
    const h = await hashPassword("Correct-Horse-9");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("Correct-Horse-9", h)).toBe(true);
    expect(await verifyPassword("wrong-password-1", h)).toBe(false);
    expect(await verifyPassword("anything", DUMMY_PASSWORD_HASH)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
});

describe("tokens", () => {
  it("are random, url-safe and hashed with a key", () => {
    const a = generateToken(), b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toBe(hashToken(a));
  });
});

describe("log redaction", () => {
  it("removes secrets and masks PII", () => {
    const out = redact({
      password: "hunter2", token: "abc", sessionToken: "x", authorization: "Bearer y", email: "maria@example.com",
      phone: "+49 170 1234567", nested: { passwordHash: "scrypt$..", note: "contact jan@example.org" }, ok: 1,
    }) as Record<string, unknown>;
    expect(out.password).toBe("[redacted]");
    expect(out.token).toBe("[redacted]");
    expect(out.sessionToken).toBe("[redacted]");
    expect(out.authorization).toBe("[redacted]");
    expect(out.email).toBe("m***@example.com");
    expect(out.phone).toBe("[pii]");
    expect((out.nested as Record<string, unknown>).passwordHash).toBe("[redacted]");
    expect((out.nested as Record<string, unknown>).note).toBe("contact j***@example.org");
    expect(out.ok).toBe(1);
    expect(JSON.stringify(out)).not.toContain("hunter2");
  });
  it("masks e-mails inside strings", () => {
    expect(maskEmail("to: a.b@c.de")).toBe("to: a***@c.de");
  });
});

describe("email templates", () => {
  it("escape user-controlled values in HTML and support RTL", () => {
    const e = renderEmail("staff_invitation", "ar", { clinicName: "<script>x</script>", url: "https://app/invite/t\"onmouseover=\"x" });
    expect(e.html).not.toContain('"onmouseover');
    expect(e.html).not.toContain("<script>");
    expect(e.html).toContain("&lt;script&gt;");
    expect(e.html).toContain('dir="rtl"');
    expect(e.subject).toContain("<script>x</script>"); // subject is plain text
  });
  it("exist for every kind in every locale", () => {
    for (const kind of ["appointment_confirmation", "appointment_rescheduled", "appointment_cancelled", "appointment_reminder", "staff_invitation", "email_verification", "password_reset"] as const) {
      for (const l of ["ar", "de", "en"] as const) expect(renderEmail(kind, l, {}).subject.length).toBeGreaterThan(3);
    }
  });
});

describe("retry backoff", () => {
  it("grows exponentially and is capped", () => {
    expect(backoffMs(1)).toBe(60_000);
    expect(backoffMs(2)).toBe(120_000);
    expect(backoffMs(20)).toBe(3_600_000);
  });
});

describe("formToObject", () => {
  it("collects [] arrays and checkbox booleans", () => {
    const fd = new FormData();
    fd.append("serviceIds[]", "a"); fd.append("serviceIds[]", "b"); fd.append("isPublic", "on"); fd.append("name", "x");
    expect(formToObject(fd)).toEqual({ serviceIds: ["a", "b"], isPublic: true, name: "x" });
  });
});
