import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { getCurrentUser } from "@/modules/auth/session";
import { cn } from "@/lib/utils";
import { wrap } from "@/features/marketing/home/ui";
import { TokenStep } from "@/features/marketing/resources/token-step";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("resources.blog.unsubscribe");
  return { title: t("meta"), robots: { index: false } };
}

/** /resources/blog/unsubscribe?id=…&sig=…: removes the address (link from any newsletter email). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const [user, nav, t] = await Promise.all([getCurrentUser(), getTranslations("site.nav"), getTranslations("resources.blog.unsubscribe")]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={Boolean(user)} base="/" />
      <main id="main" className={cn(wrap, "max-w-2xl py-20 md:py-28")}>
        <TokenStep
          kind="unsubscribe"
          id={q.id}
          sig={q.sig}
          texts={{ title: t("title"), text: t("text"), button: t("button"), okTitle: t("okTitle"), okText: t("okText"), failTitle: t("failTitle"), failText: t("failText"), link: { href: "/contact", label: t("contact") } }}
        />
      </main>
      <HomeFooter base="/" />
    </>
  );
}
