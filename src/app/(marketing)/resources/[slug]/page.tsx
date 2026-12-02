import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { getCurrentUser } from "@/modules/auth/session";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ArticlePage } from "@/features/marketing/resources/article-page";
import { findArticle } from "@/features/marketing/resources/articles";
import { ResourcesNav, toLang } from "@/features/marketing/resources/shared";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = findArticle((await params).slug);
  if (!a) return {};
  const lang = toLang(await getLocale());
  return { title: `${a.title[lang]} | Clinicsy`, description: a.summary[lang] };
}

/** /resources/[slug]: one article from articles.ts (guides and blog posts share this address). */
export default async function Article({ params }: { params: Promise<{ slug: string }> }) {
  const a = findArticle((await params).slug);
  if (!a) notFound();
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <HomeHeader signedIn={Boolean(user)} base="/" />
      <ResourcesNav current={a.kind === "post" ? "blog" : "hub"} />
      <main id="main"><ArticlePage a={a} /></main>
      <HomeFooter base="/" />
    </>
  );
}
