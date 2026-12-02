import { CalendarCheck2, CalendarDays, ChevronDown, Download, Globe, KeyRound, Languages, MailCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { TRIAL_DAYS } from "@/modules/clinics/service";
import { REMINDER_LEAD_MS } from "@/modules/notifications/queue";
import { PlanComparison } from "../home/pricing";
import { cta, wrap } from "../home/ui";

const every = [
  ["site", Globe],
  ["booking", CalendarCheck2],
  ["emails", MailCheck],
  ["calendar", CalendarDays],
  ["roles", UsersRound],
  ["security", KeyRound],
  ["export", Download],
  ["languages", Languages],
] as const;
/** Billing answers, taken from the FAQ texts so both pages always say the same. */
const questions = [["billing", "plan"], ["billing", "trialEnd"], ["billing", "switch"], ["billing", "cancel"], ["site", "domain"]] as const;

/**
 * /pricing: the plan comparison read from plans / plan_features (shared with Home), what every plan
 * includes (features no plan limit gates), and the billing questions.
 */
export async function PricingPage({ signedIn }: { signedIn: boolean }) {
  const [t, faq] = await Promise.all([getTranslations("pricing"), getTranslations("faq")]);
  const fit = t.raw("fit") as Record<string, string>;
  const vars = { trialDays: TRIAL_DAYS, reminderHours: Math.round(REMINDER_LEAD_MS / 3_600_000) };
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;

  return (
    <>
      <div className={cn(wrap, "py-14 lg:py-20")}>
        <header>
          <h1 className="fy-rise text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
          <p className="fy-rise mt-5 max-w-[60ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>
          <p className="fy-rise mt-6 flex max-w-[75ch] gap-3 rounded-2xl border border-line bg-paper p-4 leading-relaxed" style={step(2)}>
            <CalendarCheck2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            {t("trial", { trialDays: TRIAL_DAYS })}
          </p>
        </header>
        <PlanComparison signedIn={signedIn} fit={fit} />
      </div>

      <section aria-labelledby="every-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="every-title" className="text-3xl font-semibold tracking-tight md:text-5xl">{t("every.title")}</h2>
          <ul className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {every.map(([k, Icon]) => (
              <li key={k}>
                <span className="grid size-11 place-items-center rounded-xl bg-sky text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                <h3 className="mt-4 font-semibold">{t(`every.items.${k}.name`)}</h3>
                <p className="mt-1.5 leading-relaxed text-muted">{t(`every.items.${k}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="billing-faq-title" className="py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16")}>
          <div>
            <h2 id="billing-faq-title" className="text-3xl font-semibold tracking-tight md:text-5xl">{t("faq.title")}</h2>
            <Link href="/faq#billing" className={cta("quiet", "mt-8")}>{t("faq.all")}</Link>
          </div>
          <div className="border-t border-line">
            {questions.map(([g, k], i) => (
              <details key={k} open={i === 0} className="group border-b border-line">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {faq(`groups.${g}.items.${k}.q`)}
                  <ChevronDown className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="max-w-[60ch] pb-6 leading-relaxed text-muted">{faq(`groups.${g}.items.${k}.a`, vars)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="pricing-close-title" className="border-t border-line bg-paper">
        <div className={cn(wrap, "flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center")}>
          <div>
            <h2 id="pricing-close-title" className="text-3xl font-semibold tracking-tight md:text-4xl">{t("close.title")}</h2>
            <p className="mt-3 text-lg text-muted">{t("close.text")}</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {signedIn ? (
              <Link href="/app" className={cta("primary", "px-7")}>{faq("close.dashboard")}</Link>
            ) : (
              <Link href="/signup" className={cta("primary", "px-7")}>{faq("close.start")}</Link>
            )}
            <Link href="/site/demo" className={cta("quiet", "px-7")}>{faq("close.demo")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
