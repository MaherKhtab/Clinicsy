import { SESSION_TTL_MS } from "@/modules/auth/service";

/**
 * Every cookie the live site sets, as the code sets it:
 *  - clinicsy_session: modules/auth/session.ts setSessionCookie (httpOnly, Secure in production, SameSite=Lax)
 *  - clinicsy_locale: language switch (lib/prefs.ts savePref) and sign-up/sign-in (app/(auth)/actions.ts)
 *
 * Not listed: clinicsy_theme, clinicsy_sidebar, clinic and appt_q belong to the demo UI (/owner, /workspace),
 * which CareRoot hides in production. If that UI goes live, add them here.
 */
export type CookieRow = { name: string; key: "session" | "locale"; days: number; httpOnly: boolean };

export const COOKIES: CookieRow[] = [
  { name: "clinicsy_session", key: "session", days: Math.round(SESSION_TTL_MS / 86_400_000), httpOnly: true },
  { name: "clinicsy_locale", key: "locale", days: 365, httpOnly: false },
];
