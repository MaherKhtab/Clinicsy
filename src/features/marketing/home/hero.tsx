import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { HeroStage, Rise } from "./hero-stage";
import { ProductPreview } from "./preview";
import { cta, wrap } from "./ui";
import { Words } from "./words";

/**
 * 1. Hero: what is sold and to whom beside a sculpture of the specialties, then the product itself, working.
 * A deep blue glow stands behind the product, the one place the black gives way.
 * Start free trial → /signup (→ /onboarding after sign-up) and View live demo → /site/demo (the seeded demo clinic).
 * The fact above the buttons is the real 14-day trial (TRIAL_DAYS in clinics/service.ts).
 */
export async function Hero({ signedIn }: { signedIn: boolean }) {
  const [t, s] = await Promise.all([getTranslations("site"), getTranslations("site.specialties")]);
  return (
    <>
      <div className="home-depth">
        <section aria-labelledby="hero-title">
          <div className={cn(wrap, "grid items-center gap-x-12 gap-y-8 py-10 lg:min-h-[calc(86svh-4.5rem)] lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)] lg:py-6")}>
            <div>
              <h1 id="hero-title" className="home-display max-w-[14ch]"><Words text={t("hero.title")} wave /></h1>
              <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-muted"><Words text={t("hero.lead")} from={10} /></p>
              <p className="home-enter mt-3 text-muted [--i:12]">{t("hero.fact")}</p>
              <div className="home-enter mt-9 flex flex-col gap-5 [--i:6] sm:flex-row sm:items-center sm:gap-8">
                {signedIn ? (
                  <Link href="/app" className={cta("primary", "px-6")}>{t("nav.dashboard")}</Link>
                ) : (
                  <Link href="/signup" className={cta("primary", "px-6")}>{t("hero.start")}</Link>
                )}
                <Link href="/site/demo" className={cta("quiet", "px-6")}>{t("hero.demo")}</Link>
              </div>
            </div>
            <HeroStage
              group={s("title")}
              labels={{ dental: s("items.dental.name"), eye: s("items.eye.name"), derma: s("items.derma.name") }}
              pause={t("hero.pause")}
              play={t("hero.play")}
            />
          </div>
        </section>
        <section id="preview" aria-labelledby="preview-title" className={cn(wrap, "pb-16")}>
          <Rise><ProductPreview /></Rise>
        </section>
      </div>
      <div className={cn(wrap, "grid gap-x-12 gap-y-1 pt-8 lg:grid-cols-[7fr_5fr]")}>
        <h2 id="preview-title" className="home-title">{t("preview.title")}</h2>
        <p className="max-w-[60ch] leading-relaxed text-muted">{t("preview.lead")}</p>
      </div>
    </>
  );
}
