import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { ServicesNav } from "@/features/marketing/services/shared";
import { ServicesPage } from "@/features/marketing/services/services-page";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("services.hub.meta");
  return { title: t("title"), description: t("description") };
}

/** /services: the services overview (sitemap: comprehensive services, categories, customize your plan, highlights). */
export default async function Page() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={Boolean(user)} base="/" />
      <ServicesNav current="hub" />
      <main id="main">
        <ServicesPage signedIn={Boolean(user)} />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
