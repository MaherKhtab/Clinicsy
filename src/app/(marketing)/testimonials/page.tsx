import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { TestimonialsPage } from "@/features/marketing/testimonials/testimonials-page";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("testimonials.meta");
  return { title: t("title"), description: t("description") };
}

/** /testimonials: real clinic reviews from features/marketing/testimonials/data.ts. */
export default async function Testimonials() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  const signedIn = Boolean(user);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={signedIn} base="/" />
      <main id="main">
        <TestimonialsPage signedIn={signedIn} />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
