import { Check } from "lucide-react";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { Providers } from "@/components/providers";
import { Logo } from "@/components/ui/logo";
import { LocaleMenu } from "@/features/auth/locale-menu";
import { dirOf } from "@/i18n/config";
import { cn } from "@/lib/utils";

export const STEPS = ["clinic", "location", "service", "doctor", "website"] as const;

/**
 * Full-screen frame of the setup wizard (/onboarding, then /app/[clinic]/onboarding):
 * the five steps on the side on wide screens, a progress bar on phones, the step's form in the middle.
 */
export async function OnboardingFrame({ step, locale, title, lead, children }: { step: number; locale: string; title: string; lead: string; children: ReactNode }) {
  const [t, nav, auth] = await Promise.all([getTranslations("onboarding"), getTranslations("site.nav"), getTranslations("auth")]);
  const current = STEPS[step - 1]!;
  return (
    <NextIntlClientProvider>
      <Providers dir={dirOf(locale)}>
        <div className="care contents">
          <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
          <div className="grid min-h-svh lg:grid-cols-[21rem_minmax(0,1fr)]">
            <aside className="hidden border-e border-line bg-paper lg:block">
              <div className="sticky top-0 flex h-svh flex-col px-8 py-5">
                <Link href="/" aria-label={auth("home")} className="flex w-fit items-center gap-2.5 rounded-xl text-lg font-semibold">
                  <Logo className="size-9" />
                  <span>Clinicsy</span>
                </Link>
                <p className="mt-12 text-sm font-medium text-muted">{t("meta")}</p>
                <ol aria-label={t("progress")} className="relative mt-5 grid gap-1">
                  {STEPS.map((id, i) => {
                    const n = i + 1;
                    const state = n < step ? "done" : n === step ? "now" : "next";
                    return (
                      <li key={id} aria-current={state === "now" ? "step" : undefined} className="relative flex gap-4 py-3">
                        {n < STEPS.length && <span aria-hidden="true" className={cn("absolute start-[0.9375rem] top-12 bottom-0 w-px -translate-x-1/2 rtl:translate-x-1/2", n < step ? "bg-primary" : "bg-line")} />}
                        <span className={cn(
                          "relative grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums",
                          state === "done" && "bg-primary text-on-primary",
                          state === "now" && "bg-ink text-ground ring-4 ring-sky",
                          state === "next" && "border border-line text-muted",
                        )}>
                          {state === "done" ? <Check className="size-4" aria-hidden="true" /> : n}
                        </span>
                        <span className="pt-0.5">
                          <span className={cn("block font-medium", state === "next" && "text-muted")}>{t(`steps.${id}.title`)}</span>
                          <span className="block text-sm text-muted">{t(`steps.${id}.hint`)}</span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
                <p className="mt-auto max-w-[30ch] text-sm leading-relaxed text-muted">{t("later")}</p>
              </div>
            </aside>

            <div className="flex min-w-0 flex-col">
              <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-10">
                <Link href="/" aria-label={auth("home")} className="flex items-center gap-2.5 rounded-xl text-lg font-semibold lg:hidden">
                  <Logo className="size-9" />
                  <span>Clinicsy</span>
                </Link>
                <div className="ms-auto">
                  <Suspense fallback={null}><LocaleMenu current={locale} label={auth("language")} /></Suspense>
                </div>
              </header>
              <main id="main" className="flex-1 px-5 pt-6 pb-20 sm:px-10 lg:pt-14">
                <div className="fy-enter mx-auto w-full max-w-2xl">
                  <div className="lg:hidden" aria-hidden="true">
                    <p className="text-sm font-medium">{t(`steps.${current}.title`)}</p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(step / 5) * 100}%` }} />
                    </div>
                  </div>
                  <p className="mt-8 text-sm font-medium text-primary tabular-nums lg:mt-0">{t("step", { n: step })}</p>
                  <h1 className="mt-2 text-3xl leading-tight font-semibold tracking-tight text-balance md:text-4xl">{title}</h1>
                  <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted">{lead}</p>
                  <div className="mt-10">{children}</div>
                  <p className="mt-8 text-sm text-muted lg:hidden">{t("later")}</p>
                </div>
              </main>
            </div>
          </div>
        </div>
      </Providers>
    </NextIntlClientProvider>
  );
}
