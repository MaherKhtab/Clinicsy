import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Providers } from "@/components/providers";
import { NotFoundPage } from "@/features/marketing/not-found/not-found-page";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import "@/styles/lagoon.css";
import { dirOf } from "@/i18n/config";
import { getPrefs } from "@/lib/prefs.server";
import { getCurrentUser } from "@/modules/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notfound");
  return { title: t("meta"), robots: { index: false } };
}

/**
 * The site-wide 404 (sitemap: header, page not found, footer). It renders outside the (marketing)
 * layout, so it sets up the same theme and translations itself. /owner keeps its own not-found.
 */
export default async function NotFound() {
  const [{ locale }, user, nav] = await Promise.all([getPrefs(), getCurrentUser(), getTranslations("site.nav")]);
  return (
    <NextIntlClientProvider>
      <Providers dir={dirOf(locale)}>
        <div className="care lagoon contents">
          <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
          <HomeHeader signedIn={Boolean(user)} base="/" />
          <main id="main"><NotFoundPage /></main>
          <HomeFooter base="/" />
        </div>
      </Providers>
    </NextIntlClientProvider>
  );
}
