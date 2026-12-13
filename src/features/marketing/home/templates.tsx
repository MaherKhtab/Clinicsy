import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { THEME_PRESETS } from "@/modules/website/sections";
import { TEMPLATES } from "@/modules/website/templates";
import { TemplatePicker, type TemplateView } from "./template-picker";

type L3 = Record<Locale, string>;
const pick = (v: unknown, locale: Locale) => (v && typeof v === "object" && locale in v ? (v as L3)[locale] : "");

/**
 * Template gallery, shown beside the specialties: the real website templates from the backend (src/modules/website/templates.ts),
 * with their own colours, font and texts in the visitor's language.
 */
export async function Templates() {
  const [t, locale] = await Promise.all([getTranslations("site.templates"), getLocale() as Promise<Locale>]);
  const views: TemplateView[] = TEMPLATES.map((tpl) => {
    const byType = (type: string) => tpl.sections.find((s) => s.type === type) as Record<string, unknown> | undefined;
    const hero = byType("hero");
    const colours = THEME_PRESETS[tpl.theme.preset];
    return {
      key: tpl.key,
      name: tpl.name[locale],
      serif: tpl.theme.font === "serif",
      ...colours,
      title: pick(hero?.title, locale),
      subtitle: pick(hero?.subtitle, locale),
      cta: pick(hero?.ctaLabel, locale),
      nav: ["about", "services", "doctors", "contact"].map((type) => pick(byType(type)?.title, locale)).filter(Boolean),
      about: pick(byType("about")?.body, locale),
    };
  });
  return (
    <div id="templates" className="min-w-0">
      <h3 className="home-title">{t("title")}</h3>
      <p className="mt-2 mb-6 max-w-[56ch] leading-relaxed text-muted">{t("lead")}</p>
      <TemplatePicker templates={views} label={t("choose")} demo={t("demo")} />
    </div>
  );
}
