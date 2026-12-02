import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { PricingPage } from "@/features/marketing/pricing/pricing-page";
import { getCurrentUser } from "@/modules/auth/session";
import { TRIAL_DAYS } from "@/modules/clinics/service";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pricing.meta");
  return { title: t("title"), description: t("description", { trialDays: TRIAL_DAYS }) };
}

/** /pricing: plans and prices from the database, plus what every plan includes and the billing questions. */
export default async function Pricing() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  const signedIn = Boolean(user);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={signedIn} base="/" />
      <main id="main">
        <PricingPage signedIn={signedIn} />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
