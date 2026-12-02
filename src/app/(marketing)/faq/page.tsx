import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FaqPage } from "@/features/marketing/faq/faq-page";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("faq.meta");
  return { title: t("title"), description: t("description") };
}

/** /faq: all questions with search. Linked from the Home FAQ section and the footer. */
export default async function Faq() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  const signedIn = Boolean(user);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={signedIn} base="/" />
      <main id="main">
        <FaqPage signedIn={signedIn} />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
