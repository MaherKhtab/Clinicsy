import { Check } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { THEME_PRESETS } from "@/modules/website/sections";
import { TEMPLATES } from "@/modules/website/templates";

type L3 = Record<Locale, string>;
const pick = (v: unknown, locale: Locale) => (v && typeof v === "object" && locale in v ? (v as L3)[locale] : "");

/**
 * The real website templates as radio cards (name="templateKey"), each with a small picture of the site
 * in its own colours, font and hero text. Pure CSS: the checked card is styled with :has(:checked).
 */
export function TemplateChoice({ locale, legend }: { locale: Locale; legend: string }) {
  return (
    <fieldset>
      <legend className="mb-4 text-lg font-semibold">{legend}</legend>
      <div className="grid gap-4 sm:grid-cols-3">
        {TEMPLATES.map((tpl, i) => {
          const hero = tpl.sections.find((s) => s.type === "hero") as Record<string, unknown> | undefined;
          const c = THEME_PRESETS[tpl.theme.preset];
          return (
            <label
              key={tpl.key}
              className="group relative cursor-pointer rounded-2xl border border-line bg-paper p-2 transition-[border-color,box-shadow,translate] hover:-translate-y-0.5 hover:border-field has-[:checked]:border-primary has-[:checked]:ring-4 has-[:checked]:ring-sky has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary"
            >
              <input type="radio" name="templateKey" value={tpl.key} defaultChecked={i === 0} className="sr-only" />
              <span aria-hidden="true" className={cn("block overflow-hidden rounded-xl border", tpl.theme.font === "serif" && "font-serif")} style={{ background: "#ffffff", color: c.text, borderColor: c.accent }}>
                <span className="flex items-center gap-1 px-2.5 py-2">
                  <span className="size-3.5 rounded" style={{ background: c.primary }} />
                  <span className="ms-auto flex gap-1">{[0, 1, 2].map((k) => <span key={k} className="h-1 w-4 rounded-full opacity-40" style={{ background: c.text }} />)}</span>
                </span>
                <span className="block px-2.5 pt-3 pb-3.5" style={{ background: c.accent }}>
                  <span className="line-clamp-2 block text-[0.8rem] leading-snug font-semibold">{pick(hero?.title, locale)}</span>
                  <span className="mt-2 inline-block rounded px-2 py-1 text-[0.6rem] font-medium text-white" style={{ background: c.primary }}>{pick(hero?.ctaLabel, locale)}</span>
                </span>
                <span className="grid gap-1 px-2.5 py-2.5">
                  {[80, 60, 70].map((w) => <span key={w} className="h-1.5 rounded-full" style={{ background: c.accent, width: `${w}%` }} />)}
                </span>
              </span>
              <span className="flex items-center justify-between gap-2 px-1.5 pt-3 pb-1.5 font-medium">
                {tpl.name[locale]}
                <span className="grid size-6 place-items-center rounded-full border border-field text-transparent transition-colors group-has-[:checked]:border-primary group-has-[:checked]:bg-primary group-has-[:checked]:text-on-primary">
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
