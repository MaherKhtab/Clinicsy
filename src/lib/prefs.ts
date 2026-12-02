import { z } from "zod";
import { locales, type Locale } from "@/i18n/config";

/** قيمة غير معروفة في الـ cookie تعود إلى الافتراضي بدل أن تكسر الصفحة. */
export const prefsSchema = z.object({
  locale: z.enum(locales).catch("de"),
  theme: z.enum(["light", "dark", "system"]).catch("system"),
  sidebar: z.enum(["open", "collapsed"]).catch("open"),
});
export type Prefs = z.infer<typeof prefsSchema>;

/**
 * أسماء الـ cookies مطابقة للباك اند: اللغة في clinicsy_locale (src/lib/i18n/server.ts)،
 * فتبقى لغة واحدة للواجهتين. البادئة clinicsy_ تمنع التصادم مع cookies أخرى على النطاق نفسه.
 */
export const PREF_COOKIES: Record<keyof Prefs, string> = { locale: "clinicsy_locale", theme: "clinicsy_theme", sidebar: "clinicsy_sidebar" };

/** مثل getLocale في الباك اند: الـ cookie، ثم لغة المتصفح، ثم الألمانية. */
export function pickLocale(cookie: string | undefined, acceptLanguage: string | null | undefined): Locale {
  const known = (v: string | undefined): v is Locale => (locales as readonly string[]).includes(v ?? "");
  if (known(cookie)) return cookie;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (known(code)) return code;
  }
  return "de";
}

export function savePref<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  document.cookie = `${PREF_COOKIES[key]}=${value}; path=/; max-age=31536000; samesite=lax`;
}
