import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CookiesPage } from "@/features/marketing/cookies/cookies-page";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cookies.meta");
  return { title: t("title"), description: t("description") };
}

/** /cookies: the cookie policy. */
export default async function Cookies() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={Boolean(user)} base="/" />
      <main id="main"><CookiesPage /></main>
      <HomeFooter base="/" />
    </>
  );
}
