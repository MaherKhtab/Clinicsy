export const locales = ["ar", "en", "de"] as const;
export type Locale = (typeof locales)[number];
export const localeNames: Record<Locale, string> = { ar: "العربية", en: "English", de: "Deutsch" };
export const dirOf = (locale: string): "rtl" | "ltr" => (locale === "ar" ? "rtl" : "ltr");
