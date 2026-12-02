import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContactPage } from "@/features/marketing/contact/contact-page";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contact.meta");
  return { title: t("title"), description: t("description") };
}

/** /contact: contact form saved to contact_messages. Signed-in users get name and email filled in. */
export default async function Contact() {
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={Boolean(user)} base="/" />
      <main id="main">
        <ContactPage defaults={user ? { fullName: user.fullName ?? "", email: user.email } : undefined} />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
