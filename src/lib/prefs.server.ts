import { cookies, headers } from "next/headers";
import { PREF_COOKIES, pickLocale, prefsSchema } from "./prefs";

export async function getPrefs() {
  const [jar, head] = await Promise.all([cookies(), headers()]);
  const read = (key: keyof typeof PREF_COOKIES) => jar.get(PREF_COOKIES[key])?.value;
  return prefsSchema.parse({ locale: pickLocale(read("locale"), head.get("accept-language")), theme: read("theme"), sidebar: read("sidebar") });
}
