/**
 * Section-based website model. A site is a list of typed sections with LOCALISED plain-text content.
 * There is deliberately no HTML/JS/CSS field anywhere: every value is rendered as escaped text by
 * React, links are restricted to https/mailto/tel, and colours come from a fixed palette.
 */
import { z } from "zod";

export const LOCALES = ["ar", "de", "en"] as const;
export type Locale = (typeof LOCALES)[number];

const plain = (max: number) =>
  z.string().max(max).transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ""));

/** {ar?, de?, en?} with at least one value. */
export const localized = (max: number) =>
  z.object({ ar: plain(max).optional(), de: plain(max).optional(), en: plain(max).optional() }).strict();
export type Localized = z.infer<ReturnType<typeof localized>>;

const safeUrl = z
  .string()
  .max(500)
  .refine((u) => /^(https:\/\/|mailto:|tel:)/i.test(u), "unsafe_url");

const base = { id: z.string().regex(/^[a-z0-9-]{1,40}$/), visible: z.boolean().default(true) };

export const heroSection = z.object({
  ...base, type: z.literal("hero"),
  title: localized(120), subtitle: localized(300), ctaLabel: localized(40),
  imageUrl: safeUrl.refine((u) => u.startsWith("https://"), "https_only").optional(),
}).strict();

export const aboutSection = z.object({ ...base, type: z.literal("about"), title: localized(120), body: localized(3000) }).strict();
export const servicesSection = z.object({ ...base, type: z.literal("services"), title: localized(120), intro: localized(500) }).strict();
export const doctorsSection = z.object({ ...base, type: z.literal("doctors"), title: localized(120), intro: localized(500) }).strict();
export const hoursSection = z.object({ ...base, type: z.literal("hours"), title: localized(120) }).strict();
export const bookingSection = z.object({ ...base, type: z.literal("booking"), title: localized(120), body: localized(500), ctaLabel: localized(40) }).strict();
export const faqSection = z.object({
  ...base, type: z.literal("faq"), title: localized(120),
  items: z.array(z.object({ q: localized(200), a: localized(1000) }).strict()).max(20),
}).strict();
export const testimonialsSection = z.object({
  ...base, type: z.literal("testimonials"), title: localized(120),
  items: z.array(z.object({ quote: localized(500), author: plain(80) }).strict()).max(12),
}).strict();
export const contactSection = z.object({
  ...base, type: z.literal("contact"), title: localized(120), body: localized(500),
  mapUrl: safeUrl.optional(),
}).strict();

export const sectionSchema = z.discriminatedUnion("type", [
  heroSection, aboutSection, servicesSection, doctorsSection, hoursSection,
  bookingSection, faqSection, testimonialsSection, contactSection,
]);
export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section["type"];
export const SECTION_TYPES: SectionType[] = [
  "hero", "about", "services", "doctors", "hours", "booking", "faq", "testimonials", "contact",
];

export const sectionsSchema = z.array(sectionSchema).max(30).superRefine((arr, ctx) => {
  const ids = new Set<string>();
  for (const s of arr) {
    if (ids.has(s.id)) ctx.addIssue({ code: "custom", message: `duplicate_section_id:${s.id}` });
    ids.add(s.id);
  }
});

/** Fixed palette: themes cannot inject arbitrary CSS. */
export const THEME_PRESETS = {
  teal: { primary: "#0f766e", accent: "#ccfbf1", text: "#0f172a" },
  blue: { primary: "#1d4ed8", accent: "#dbeafe", text: "#0f172a" },
  rose: { primary: "#be123c", accent: "#ffe4e6", text: "#1f2937" },
  violet: { primary: "#6d28d9", accent: "#ede9fe", text: "#1e1b4b" },
  slate: { primary: "#334155", accent: "#e2e8f0", text: "#0f172a" },
} as const;
export type ThemePreset = keyof typeof THEME_PRESETS;

export const themeSchema = z.object({
  preset: z.enum(Object.keys(THEME_PRESETS) as [ThemePreset, ...ThemePreset[]]),
  font: z.enum(["sans", "serif"]).default("sans"),
}).strict();
export type Theme = z.infer<typeof themeSchema>;

export const draftSchema = z.object({
  theme: themeSchema,
  enabledLocales: z.array(z.enum(LOCALES)).min(1).max(3),
  defaultLocale: z.enum(LOCALES),
  sections: sectionsSchema,
}).refine((d) => d.enabledLocales.includes(d.defaultLocale), "default_locale_not_enabled");
export type WebsiteDraft = z.infer<typeof draftSchema>;

/** Published snapshot = validated draft + immutable metadata. */
export interface WebsiteSnapshot extends WebsiteDraft {
  templateKey: string;
  publishedAt: string;
  versionNumber: number;
}

export function pickLocale(value: Localized | undefined, locale: Locale, fallback: Locale): string {
  if (!value) return "";
  return value[locale] || value[fallback] || value.en || value.de || value.ar || "";
}

export const isRtl = (l: Locale) => l === "ar";
