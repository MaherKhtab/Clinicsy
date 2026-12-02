import { ArrowUpRight, Bell, CalendarDays, Globe, Headset, LayoutTemplate, MousePointerClick, PhoneCall, PlugZap, Users } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";
import { listPublicPlans, type PublicPlan } from "@/modules/billing/public";
import { subdomainUrl } from "@/modules/domains/service";
import { REMINDER_LEAD_MS } from "@/modules/notifications/queue";
import { cta, wrap } from "../home/ui";
import { PlanFinder, type FinderPlan } from "./plan-finder";
import { PageHead, h2 } from "./shared";

const help = [
  ["consultations", PhoneCall, "/services/consultations"],
  ["integration", PlugZap, "/services/integration"],
  ["support", Headset, "/services/support"],
] as const;

const categories = [
  ["website", LayoutTemplate],
  ["booking", MousePointerClick],
  ["calendar", CalendarDays],
  ["team", Users],
  ["emails", Bell],
  ["address", Globe],
] as const;

/** Limit of one plan_features row as the plan finder reads it. */
const limit = (p: PublicPlan, key: string) => {
  const f = p.features[key];
  return !f?.enabled ? false : f.limit;
};

/**
 * /services, as in the sitemap: header, the three services (each with its own page),
 * service categories (the product's parts), "customize your plan" (plan finder on the
 * database limits) and service highlights (the demo clinic's site, in place of a video).
 */
export async function ServicesPage({ signedIn }: { signedIn: boolean }) {
  const [t, site, preview, pricing, locale] = await Promise.all([getTranslations("services.hub"), getTranslations("site.sample"), getTranslations("site.preview"), getTranslations("site.pricing"), getLocale()]);
  let plans: PublicPlan[] = [];
  try {
    plans = await listPublicPlans();
  } catch (err) {
    logger.error("services.plans", { err: String(err) });
  }
  const finder: FinderPlan[] = plans.map((p) => ({
    key: p.key,
    name: pricing.has(`plans.${p.key}`) ? pricing(`plans.${p.key}`) : p.name,
    price: new Intl.NumberFormat(locale, { style: "currency", currency: p.currency, maximumFractionDigits: 0 }).format(p.priceCents / 100),
    branches: limit(p, "branches"),
    doctors: limit(p, "doctors"),
    staff: limit(p, "staff"),
    domain: limit(p, "custom_domain") !== false,
  }));
  const startHref = signedIn ? "/app" : "/signup";
  const reminderHours = Math.round(REMINDER_LEAD_MS / 3_600_000);
  const demoUrl = subdomainUrl("demo").replace(/^https?:\/\//, "");

  return (
    <>
      <PageHead title={t("title")} lead={t("lead")}>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={startHref} className={cta("primary", "px-7")}>{t(signedIn ? "dashboard" : "start")}</Link>
          <Link href="/services/consultations" className={cta("quiet", "px-7")}>{t("call")}</Link>
        </div>
      </PageHead>

      <section aria-labelledby="help-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="help-title" className={h2}>{t("help.title")}</h2>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {help.map(([key, Icon, href]) => (
              <li key={key}>
                <Link href={href} className="group flex h-full flex-col rounded-3xl border border-line bg-ground p-7 transition-[translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary">
                  <span className="grid size-12 place-items-center rounded-2xl bg-sky text-primary"><Icon className="size-6" aria-hidden="true" /></span>
                  <h3 className="mt-6 text-xl font-semibold">{t(`help.items.${key}.name`)}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{t(`help.items.${key}.text`)}</p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-6 font-medium text-primary">
                    {t(`help.items.${key}.link`)}
                    <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="categories-title" className="py-20 md:py-24">
        <div className={wrap}>
          <h2 id="categories-title" className={h2}>{t("categories.title")}</h2>
          <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted">{t("categories.lead")}</p>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map(([key, Icon], i) => (
              <li key={key} className={cn("rounded-3xl border border-line p-7", i === 0 || i === 4 ? "bg-sky/40" : "bg-paper")}>
                <Icon className="size-6 text-primary" aria-hidden="true" />
                <h3 className="mt-5 text-lg font-semibold">{t(`categories.items.${key}.name`)}</h3>
                <p className="mt-2 leading-relaxed text-muted">{t(`categories.items.${key}.text`, { reminderHours })}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="plan-title" className="border-y border-line bg-ground py-20 md:py-24">
        <div className={wrap}>
          <h2 id="plan-title" className={h2}>{t("plan.title")}</h2>
          <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted">{t("plan.lead")}</p>
          {finder.length === 0 ? (
            <p role="status" className="mt-10 rounded-2xl border border-line bg-paper p-6 text-muted">{t("plan.empty")}</p>
          ) : (
            <PlanFinder
              plans={finder}
              startHref={startHref}
              labels={{
                locations: t("plan.locations"), doctors: t("plan.doctors"), staff: t("plan.staff"), domain: t("plan.domain"),
                less: t("plan.less"), more: t("plan.more"), result: t("plan.result"), perMonth: t("plan.perMonth"),
                none: t("plan.none"), contact: t("plan.contact"), compare: t("plan.compare"), start: t(signedIn ? "dashboard" : "start"),
              }}
            />
          )}
        </div>
      </section>

      <section aria-labelledby="highlights-title" className="bg-paper py-20 md:py-24">
        <div className={cn(wrap, "grid items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16")}>
          <div>
            <h2 id="highlights-title" className={h2}>{t("highlights.title")}</h2>
            <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-muted">{t("highlights.lead")}</p>
            <Link href="/site/demo" className={cta("primary", "mt-8 px-7")}>{t("highlights.open")}</Link>
          </div>
          {/* The demo clinic's site, drawn from the same sample texts as Home; the link above opens the real one. */}
          <Link href="/site/demo" tabIndex={-1} aria-hidden="true" className="group block overflow-hidden rounded-3xl border border-line bg-ground shadow-[0_40px_70px_-45px_color-mix(in_oklab,var(--ink)_45%,transparent)]">
            <div className="flex items-center gap-2 border-b border-line bg-paper px-4 py-3">
              <span className="size-2.5 rounded-full bg-line" /><span className="size-2.5 rounded-full bg-line" /><span className="size-2.5 rounded-full bg-line" />
              <span dir="ltr" className="ms-3 truncate rounded-lg bg-ground px-3 py-1 text-xs text-muted">{demoUrl}</span>
            </div>
            <div className="grid gap-6 p-6 md:grid-cols-[1.2fr_1fr] md:p-8">
              <div className="rounded-2xl bg-sky/60 p-6 transition-transform duration-300 group-hover:scale-[1.02]">
                <p className="text-sm text-primary">{site("clinic")}</p>
                <p className="mt-2 text-2xl font-semibold text-balance">{preview("siteHero")}</p>
                <p className="mt-2 text-sm text-muted">{preview("siteSub")}</p>
                <span className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-primary px-4 text-sm font-medium text-on-primary">{preview("siteBook")}</span>
              </div>
              <div className="grid content-start gap-3">
                <p className="text-sm font-semibold">{t("highlights.free")}</p>
                <div className="grid grid-cols-3 gap-2">
                  {["09:00", "09:30", "10:30", "11:00", "14:00", "15:30"].map((time, i) => (
                    <span key={time} dir="ltr" className={cn("rounded-lg border py-2 text-center text-sm tabular-nums", i === 2 ? "border-primary bg-primary text-on-primary" : "border-line bg-paper")}>{time}</span>
                  ))}
                </div>
                <span className="mt-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm">{site("service")} · {site("doctor")}</span>
              </div>
            </div>
          </Link>
        </div>
      </section>
    </>
  );
}
