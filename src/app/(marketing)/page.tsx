import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Features } from "@/features/marketing/home/features";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { Hero } from "@/features/marketing/home/hero";
import { HowItWorks } from "@/features/marketing/home/how";
import { Pricing } from "@/features/marketing/home/pricing";
import { ProductPreview } from "@/features/marketing/home/preview";
import { Specialties } from "@/features/marketing/home/specialties";
import { Templates } from "@/features/marketing/home/templates";
import { Close, Faq, Security } from "@/features/marketing/home/trust";
import { Heading, Screen } from "@/features/marketing/home/ui";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("site.meta");
  return { title: t("title"), description: t("description"), openGraph: { title: t("title"), description: t("description"), type: "website" } };
}

/**
 * Home of the public Clinicsy site, in the order agreed with the client:
 * nav, hero, product preview, features, how it works, specialties, templates, plans, security, FAQ, last call, footer.
 */
export default async function HomePage() {
  const [user, t] = await Promise.all([getCurrentUser(), getTranslations("site")]);
  const signedIn = Boolean(user);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{t("nav.skip")}</a>
      <HomeHeader signedIn={signedIn} />
      <main id="main">
        <Hero signedIn={signedIn} />
        <Screen id="preview" tone="paper">
          <Heading id="preview" title={t("preview.title")} lead={t("preview.lead")} />
          <ProductPreview />
        </Screen>
        <Features />
        <HowItWorks />
        <Specialties />
        <Templates />
        <Pricing signedIn={signedIn} />
        <Security />
        <Faq />
        <Close signedIn={signedIn} />
      </main>
      <HomeFooter />
    </>
  );
}
