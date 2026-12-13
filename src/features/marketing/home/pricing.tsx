import { Check, Minus } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { listPublicPlans, type PublicPlan } from "@/modules/billing/public";
import { logger } from "@/lib/logger";
import { Heading, Section, cta } from "./ui";

const rows = ["branches", "doctors", "staff", "website_locales", "custom_domain", "email_reminders"] as const;
/** The plan new clinics trial on (bootstrap_trial_subscription in migration 0004). */
const TRIAL_PLAN = "professional";

/**
 * 5. Plan comparison: prices and limits read from the plans / plan_features tables,
 * the same rows the entitlement guard enforces, so the page can never promise more than the product allows.
 */
export async function Pricing({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations("site.pricing");
  return (
    <Section id="pricing" band="tint">
      <Heading id="pricing" title={t("title")} lead={t("lead")} />
      <PlanComparison signedIn={signedIn} />
      <Link href="/pricing" className="mt-4 inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">{t("details")}</Link>
    </Section>
  );
}

/**
 * The plan table (wide screens) and plan cards (phones), shared by Home and /pricing.
 * `fit` adds one line under each plan name saying who it suits.
 */
export async function PlanComparison({ signedIn, fit }: { signedIn: boolean; fit?: Record<string, string> }) {
  const [t, locale] = await Promise.all([getTranslations("site.pricing"), getLocale()]);
  let plans: PublicPlan[] = [];
  try {
    plans = await listPublicPlans();
  } catch (err) {
    logger.error("site.pricing", { err: String(err) });
  }
  const price = (p: PublicPlan) => new Intl.NumberFormat(locale, { style: "currency", currency: p.currency, maximumFractionDigits: 0 }).format(p.priceCents / 100);
  const value = (p: PublicPlan, row: (typeof rows)[number]) => {
    const f = p.features[row];
    if (!f?.enabled) return <><Minus className="mx-auto size-4 text-muted" aria-hidden="true" /><span className="sr-only">{t("no")}</span></>;
    if (f.limit === null) return <><Check className="mx-auto size-5 text-primary" aria-hidden="true" /><span className="sr-only">{t("yes")}</span></>;
    return <span className="tabular-nums">{f.limit}</span>;
  };
  const href = signedIn ? "/app" : "/signup";
  const name = (p: PublicPlan) => (t.has(`plans.${p.key}`) ? t(`plans.${p.key}`) : p.name);

  return (
    <>
      {plans.length === 0 ? (
        <p role="status" className="mt-10 rounded-2xl border border-line bg-paper p-6 text-muted">{t("empty")}</p>
      ) : (
        <>
          {/* Wide screens: one comparison table. */}
          <div className="mt-10 hidden overflow-hidden rounded-2xl border border-line bg-paper md:block">
            <table className="w-full table-fixed text-center">
              <caption className="sr-only">{t("title")}</caption>
              <thead>
                <tr className="align-top">
                  <th scope="col" className="w-[28%] px-6 py-5 text-start font-medium text-muted">{t("feature")}</th>
                  {plans.map((p) => (
                    <th key={p.key} scope="col" className={cn("px-6 py-5 font-normal", p.key === TRIAL_PLAN && "bg-sky/45")}>
                      <span className="block text-lg font-semibold">{name(p)}</span>
                      {fit?.[p.key] && <span className="mx-auto mt-1 block max-w-[24ch] text-sm text-muted">{fit[p.key]}</span>}
                      <span className="mt-1 block text-4xl font-semibold tracking-tight tabular-nums">{price(p)}</span>
                      <span className="block text-sm text-muted">{t("perMonth")}</span>
                      <span className={cn("mt-3 block min-h-5 text-xs", p.key === TRIAL_PLAN ? "text-primary" : "invisible")}>{t("trial")}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row} className="border-t border-line">
                    <th scope="row" className="px-6 py-3 text-start font-normal">{t(`rows.${row}`)}</th>
                    {plans.map((p) => <td key={p.key} className={cn("px-6 py-3", p.key === TRIAL_PLAN && "bg-sky/45")}>{value(p, row)}</td>)}
                  </tr>
                ))}
                <tr className="border-t border-line">
                  <td />
                  {plans.map((p) => (
                    <td key={p.key} className={cn("px-6 py-5", p.key === TRIAL_PLAN && "bg-sky/45")}>
                      <Link href={href} className={cta(p.key === TRIAL_PLAN ? "primary" : "quiet", "w-full")}>{t("choose", { plan: name(p) })}</Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Phones: one card per plan with the same rows. */}
          <ul className="mt-10 grid gap-5 md:hidden">
            {plans.map((p) => (
              <li key={p.key} className={cn("rounded-2xl border bg-paper p-6", p.key === TRIAL_PLAN ? "border-primary" : "border-line")}>
                <p className="text-lg font-semibold">{name(p)}</p>
                {fit?.[p.key] && <p className="mt-1 text-sm text-muted">{fit[p.key]}</p>}
                <p className="mt-1"><span className="text-3xl font-semibold tabular-nums">{price(p)}</span> <span className="text-sm text-muted">{t("perMonth")}</span></p>
                {p.key === TRIAL_PLAN && <p className="mt-2 text-sm text-primary">{t("trial")}</p>}
                <dl className="mt-5 grid gap-3">
                  {rows.map((row) => (
                    <div key={row} className="flex items-center justify-between gap-4 border-t border-line pt-3">
                      <dt>{t(`rows.${row}`)}</dt>
                      <dd className="min-w-6 text-center">{value(p, row)}</dd>
                    </div>
                  ))}
                </dl>
                <Link href={href} className={cta(p.key === TRIAL_PLAN ? "primary" : "quiet", "mt-6 w-full")}>{t("choose", { plan: name(p) })}</Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
