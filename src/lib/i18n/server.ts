import "server-only";
import { cookies, headers } from "next/headers";
import { dirOf, INTL_LOCALE, LOCALES, translate, type DictKey, type Locale } from "./dictionaries";

export const LOCALE_COOKIE = "clinicsy_locale";

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as string[]).includes(v);
}

/** UI locale: explicit cookie → Accept-Language → German default (primary market). */
export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  const al = (await headers()).get("accept-language") ?? "";
  for (const part of al.split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLocale(code)) return code;
  }
  return "de";
}

export async function getI18n(forced?: Locale) {
  const locale = forced ?? (await getLocale());
  return {
    locale,
    dir: dirOf(locale),
    intl: INTL_LOCALE[locale],
    t: (key: DictKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
  };
}
export type I18n = Awaited<ReturnType<typeof getI18n>>;
