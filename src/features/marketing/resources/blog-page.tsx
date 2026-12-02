import { Quote } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { wrap } from "../home/ui";
import { PageHead, h2 } from "../services/shared";
import { articles, insights, newest } from "./articles";
import { ArticleCard, toLang } from "./shared";
import { SubscribeForm } from "./subscribe-form";

/**
 * /resources/blog, as in the sitemap: recent posts, expert insights (hidden until a real, permitted
 * quote is in ./articles.ts) and the subscribe form (double opt-in, newsletter_subscribers).
 */
export async function BlogPage() {
  const [t, locale] = await Promise.all([getTranslations("resources"), getLocale()]);
  const lang = toLang(locale);
  const posts = newest(articles.filter((a) => a.kind === "post"));

  return (
    <>
      <PageHead title={t("blog.title")} lead={t("blog.lead")} />

      <section aria-labelledby="recent-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="recent-title" className={h2}>{t("blog.recent.title")}</h2>
          {posts.length === 0 ? (
            <p className="mt-8 text-muted">{t("blog.recent.empty")}</p>
          ) : (
            <ul className="mt-12 grid gap-5 lg:grid-cols-2">
              {posts.map((a) => <li key={a.slug}><ArticleCard a={a} lang={lang} locale={locale} minutesLabel={t("minutes", { n: "{n}" })} wide /></li>)}
            </ul>
          )}
        </div>
      </section>

      {insights.length > 0 && (
        <section aria-labelledby="insights-title" className="py-20 md:py-24">
          <div className={wrap}>
            <h2 id="insights-title" className={h2}>{t("blog.insights.title")}</h2>
            <ul className="mt-12 grid gap-5 md:grid-cols-2">
              {insights.map((i) => (
                <li key={i.id}>
                  <figure className="h-full rounded-3xl border border-line bg-paper p-8">
                    <Quote className="size-7 text-primary" aria-hidden="true" />
                    <blockquote lang={i.lang} dir={i.lang === "ar" ? "rtl" : "ltr"} className="mt-4 text-lg leading-relaxed"><p>{i.quote}</p></blockquote>
                    <figcaption className="mt-6 border-t border-line pt-4"><span className="block font-semibold">{i.name}</span><span className="text-sm text-muted">{i.role[lang]}</span></figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section id="subscribe" aria-labelledby="subscribe-title" className={cn("scroll-mt-18 py-20 md:py-24", insights.length > 0 && "border-t border-line bg-paper")}>
        <div className={cn(wrap, "grid items-start gap-10 lg:grid-cols-2 lg:gap-16")}>
          <div>
            <h2 id="subscribe-title" className={h2}>{t("blog.subscribe.title")}</h2>
            <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-muted">{t("blog.subscribe.text")}</p>
            <ol className="mt-8 grid gap-3">
              {(t.raw("blog.subscribe.steps") as string[]).map((s, n) => (
                <li key={s} className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sky font-semibold text-primary tabular-nums">{n + 1}</span>{s}
                </li>
              ))}
            </ol>
          </div>
          <SubscribeForm />
        </div>
      </section>
    </>
  );
}
