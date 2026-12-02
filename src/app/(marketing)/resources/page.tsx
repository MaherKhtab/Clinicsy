import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { getCurrentUser } from "@/modules/auth/session";
import { ResourcesPage } from "@/features/marketing/resources/resources-page";
import { ResourcesNav } from "@/features/marketing/resources/shared";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("resources.hub.meta");
  return { title: t("title"), description: t("description") };
}

/** /resources: latest articles, guides, checklists and resource FAQs. */
export default async function Resources() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={Boolean(user)} base="/" />
      <ResourcesNav current="hub" />
      <main id="main"><ResourcesPage /></main>
      <HomeFooter base="/" />
    </>
  );
}
