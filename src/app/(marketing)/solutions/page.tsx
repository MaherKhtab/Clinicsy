import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { SolutionsPage } from "@/features/marketing/solutions/solutions-page";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("solutions.meta");
  return { title: t("title"), description: t("description") };
}

/** /solutions: what Clinicsy does for the owner, reception, doctors and patients. */
export default async function Solutions() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  const signedIn = Boolean(user);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={signedIn} base="/" />
      <main id="main">
        <SolutionsPage signedIn={signedIn} />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
