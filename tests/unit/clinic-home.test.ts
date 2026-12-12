import { describe, expect, it } from "vitest";
import { siteStatus, whatsappHref } from "@/app/app/[clinic]/(shell)/home";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";

describe("clinic home site status", () => {
  it("stays unpaid during the free trial, even with a published site", () => {
    expect(siteStatus({ usable: true, status: "trialing" }, true)).toBe("unpaid");
  });
  it("is unpaid without a usable subscription", () => {
    expect(siteStatus({ usable: false, status: "canceled" }, true)).toBe("unpaid");
  });
  it("follows the published state once subscribed", () => {
    expect(siteStatus({ usable: true, status: "active" }, true)).toBe("open");
    expect(siteStatus({ usable: true, status: "active" }, false)).toBe("locked");
    expect(siteStatus({ usable: true, status: "past_due" }, true)).toBe("open");
  });
});

describe("clinic home WhatsApp link", () => {
  it("gives no link while the number is missing", () => {
    expect(whatsappHref("")).toBeNull();
    expect(whatsappHref(" + - ")).toBeNull();
  });
  it("keeps only the digits of the number", () => {
    expect(whatsappHref("+49 30-219 284")).toBe("https://wa.me/4930219284");
  });
});

describe("clinic home and site-lock texts", () => {
  const keys = [
    "home.locked", "home.open", "home.activate", "home.publish", "home.question", "home.whatsapp", "home.whatsappSoon",
    "home.welcome", "home.lead", "home.site.title", "home.site.text", "home.site.cta", "home.domain.title", "home.domain.text", "home.domain.cta",
    "lock.title", "lock.lead", "lock.password", "lock.show", "lock.save", "lock.lock", "lock.activate", "lock.preparing", "lock.preview",
    "lock.closedTitle", "lock.closedSoon", "lock.owner", "lock.enter",
  ];
  it("exist in ar, de and en", () => {
    for (const l of ["ar", "de", "en"] as const) {
      const dict = DICTIONARIES[l] as Record<string, string>;
      expect(keys.filter((k) => !dict[k]), l).toEqual([]);
    }
  });
  it("use the owner's Arabic wording", () => {
    const ar = DICTIONARIES.ar as Record<string, string>;
    expect([ar["home.locked"], ar["home.open"], ar["home.question"], ar["lock.title"], ar["lock.closedTitle"], ar["lock.closedSoon"]])
      .toEqual(["تم قفل الموقع", "الموقع مفتوح", "هل لديك أسئلة؟", "كلمة سر قفل أو تفعيل الموقع", "الموقع مغلق حالياً", "سيفتح قريباً"]);
    expect(ar["home.site.title"]).toBe("أنشئ موقع عيادتك");
    expect(ar["home.domain.title"]).toBe("احجز عنوان ويب لعيادتك");
  });
});
