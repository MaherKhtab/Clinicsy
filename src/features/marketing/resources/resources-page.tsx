import { ArrowUpRight, FileDown } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { wrap } from "../home/ui";
import { PageHead, Questions, h2 } from "../services/shared";
import { articles, newest } from "./articles";
import { checklists } from "./checklists";
import { ArticleCard, articleIcon, toLang } from "./shared";

const faqLinks: Record<string, { href: string; key: string }[]> = {
  new: [{ href: "/resources/blog#subscribe", key: "blog" }],
  missing: [{ href: "/faq", key: "faq" }, { href: "/services/support", key: "support" }],
};

/**
 * /resources, as in the sitemap: latest articles and updates, tips and guides,
 * resource downloads (printable checklists) and resource FAQs. Content: ./articles.ts and ./checklists.ts.
 */
export async function ResourcesPage() {
  const [t, locale, nav, footer] = await Promise.all([getTranslations("resources"), getLocale(), getTranslations("resources.nav"), getTranslations("site.footer")]);
  const lang = toLang(locale);
  const latest = newest(articles).slice(0, 3);
  const guides = newest(articles.filter((a) => a.kind === "guide"));
  const linkLabel = (key: string) => (key === "blog" ? nav("blog") : footer(key === "faq" ? "faq" : "support"));

  return (
    <>
      <PageHead title={t("hub.title")} lead={t("hub.lead")} />

      <section aria-labelledby="latest-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="latest-title" className={h2}>{t("hub.latest.title")}</h2>
            <Link href="/resources/blog" className="font-medium text-primary underline-offset-4 hover:underline">{t("hub.latest.blog")}</Link>
          </div>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {latest.map((a) => <li key={a.slug}><ArticleCard a={a} lang={lang} locale={locale} minutesLabel={t("minutes", { n: "{n}" })} /></li>)}
          </ul>
        </div>
      </section>

      <section aria-labelledby="guides-title" className="py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16")}>
          <div>
            <h2 id="guides-title" className={h2}>{t("hub.guides.title")}</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">{t("hub.guides.lead")}</p>
          </div>
          <ul className="divide-y divide-line rounded-3xl border border-line bg-paper">
            {guides.map((a) => {
              const Icon = articleIcon(a.slug);
              return (
                <li key={a.slug}>
                  <Link href={`/resources/${a.slug}`} className="group flex items-start gap-4 px-6 py-5 transition-colors hover:bg-ground md:px-8">
                    <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{a.title[lang]}</span>
                      <span className="mt-1 block leading-relaxed text-muted">{a.summary[lang]}</span>
                    </span>
                    <ArrowUpRight className="mt-1 size-5 shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:text-primary rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section aria-labelledby="downloads-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="downloads-title" className={h2}>{t("hub.downloads.title")}</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted">{t("hub.downloads.lead")}</p>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {checklists.map((c) => (
              <li key={c.id}>
                <Link href={`/resources/checklists/${c.id}`} className="group flex h-full flex-col rounded-3xl border border-line bg-ground p-7 transition-[translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary">
                  <span className="grid size-12 place-items-center rounded-2xl bg-sky text-primary"><FileDown className="size-6" aria-hidden="true" /></span>
                  <span className="mt-5 text-lg font-semibold">{c.title[lang]}</span>
                  <span className="mt-2 leading-relaxed text-muted">{c.intro[lang]}</span>
                  <span className="mt-auto flex items-center justify-between pt-6 text-sm">
                    <span className="font-medium text-primary">{t("hub.downloads.open")}</span>
                    <span className="text-muted">{t("hub.downloads.points", { n: c.groups[lang].reduce((n, g) => n + g.items.length, 0) })}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="rfaq-title" className="py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16")}>
          <h2 id="rfaq-title" className={h2}>{t("hub.faq.title")}</h2>
          <Questions
            items={(["free", "pdf", "languages", "new", "missing"] as const).map((k) => ({
              id: k,
              q: t(`hub.faq.items.${k}.q`),
              a: t(`hub.faq.items.${k}.a`),
              link: faqLinks[k]?.[0] ? { href: faqLinks[k][0].href, label: linkLabel(faqLinks[k][0].key) } : undefined,
              extra: faqLinks[k]?.[1] ? { href: faqLinks[k][1].href, label: linkLabel(faqLinks[k][1].key) } : undefined,
            }))}
          />
        </div>
      </section>
    </>
  );
}
