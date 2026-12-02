import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { ServicesNav } from "@/features/marketing/services/shared";
import { IntegrationPage } from "@/features/marketing/services/integration-page";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("services.integration.meta");
  return { title: t("title"), description: t("description") };
}

/** /services/integration: what Clinicsy connects with today and a request form for more. */
export default async function Page() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={Boolean(user)} base="/" />
      <ServicesNav current="integration" />
      <main id="main">
        <IntegrationPage defaults={user ? { fullName: user.fullName ?? "", email: user.email } : undefined} />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
