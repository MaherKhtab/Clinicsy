import { CalendarCheck2, Check, Stethoscope, UserRound } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { cta, wrap } from "./ui";

/**
 * 2. Hero: what is sold and to whom, one hard fact (the real 14-day trial, TRIAL_DAYS in clinics/service.ts),
 * Start free trial → /signup (→ /onboarding after sign-up) and View live demo → /site/demo (the seeded demo clinic).
 */
export async function Hero({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations("site");
  return (
    <section aria-labelledby="hero-title" className="relative flex items-center overflow-hidden lg:min-h-[calc(100svh-4.5rem)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--line)_1px,transparent_1.5px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_60%_70%_at_75%_45%,black,transparent)]" />
      <div className={cn(wrap, "relative grid items-center gap-14 py-16 lg:grid-cols-[7fr_5fr] lg:py-10")}>
        <div>
          <h1 id="hero-title" className="fy-rise max-w-[15ch] text-5xl leading-[1.08] font-semibold tracking-tight text-balance md:text-7xl">{t("hero.title")}</h1>
          <p className="fy-rise mt-6 max-w-[50ch] text-lg leading-relaxed text-muted md:text-xl" style={{ "--i": 1 } as React.CSSProperties}>{t("hero.lead")}</p>
          <p className="fy-rise mt-6 flex items-center gap-2 font-medium" style={{ "--i": 2 } as React.CSSProperties}>
            <CalendarCheck2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
            {t("hero.fact")}
          </p>
          <div className="fy-rise mt-8 flex flex-col gap-3 sm:flex-row" style={{ "--i": 3 } as React.CSSProperties}>
            {signedIn ? (
              <Link href="/app" className={cta("primary", "px-7")}>{t("nav.dashboard")}</Link>
            ) : (
              <Link href="/signup" className={cta("primary", "px-7")}>{t("hero.start")}</Link>
            )}
            <Link href="/site/demo" className={cta("quiet", "px-7")}>{t("hero.demo")}</Link>
          </div>
        </div>
        <Phone />
      </div>
    </section>
  );
}

/** The patient's side: the clinic's booking page on a phone. Decorative, built in HTML. */
async function Phone() {
  const t = await getTranslations("site.sample");
  const slots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"];
  const taken = new Set(["09:30", "11:00"]);
  return (
    <div aria-hidden="true" className="fy-enter mx-auto w-full max-w-[19rem] rounded-[2.75rem] border-[10px] border-ink bg-paper p-4 shadow-[0_40px_70px_-35px_color-mix(in_oklab,var(--ink)_55%,transparent)]" style={{ "--i": 3 } as React.CSSProperties}>
      <span className="mx-auto mb-4 block h-1.5 w-16 rounded-full bg-line" />
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-primary text-on-primary"><Stethoscope className="size-4.5" /></span>
        <p className="text-sm leading-tight font-semibold">{t("clinic")}</p>
      </div>
      <div className="mt-4 rounded-xl bg-ground p-3">
        <p className="text-sm font-medium">{t("service")}</p>
        <p className="mt-0.5 text-xs text-muted">{t("minutes", { n: 30 })}</p>
      </div>
      <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-primary bg-sky/50 p-2.5">
        <span className="grid size-8 place-items-center rounded-full bg-paper text-primary"><UserRound className="size-4" /></span>
        <p className="text-sm">{t("doctor")}</p>
        <Check className="ms-auto size-4 text-primary" />
      </div>
      <div className="mt-4 flex gap-1.5 text-xs">
        <span className="rounded-full border border-line px-3 py-1.5 text-muted">{t("today")}</span>
        <span className="rounded-full bg-ink px-3 py-1.5 text-ground">{t("tomorrow")}</span>
      </div>
      <div dir="ltr" className="mt-3 grid grid-cols-3 gap-1.5">
        {slots.map((s) => (
          <span key={s} className={cn("rounded-lg border py-2 text-center text-xs tabular-nums", s === "10:30" ? "border-primary bg-primary text-on-primary" : taken.has(s) ? "border-transparent bg-ground text-muted line-through" : "border-line")}>{s}</span>
        ))}
      </div>
      <span className="mt-4 block rounded-xl bg-primary py-3 text-center text-sm font-medium text-on-primary">{t("book")}</span>
    </div>
  );
}
