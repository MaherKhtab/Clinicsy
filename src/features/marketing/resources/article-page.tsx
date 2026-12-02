import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { wrap } from "../home/ui";
import { articles, newest, readMinutes, type Article } from "./articles";
import { ArticleCard, articleIcon, formatDate, toLang } from "./shared";

/** /resources/[slug]: one guide or blog post, with two more of the same kind below. */
export async function ArticlePage({ a }: { a: Article }) {
  const [t, locale] = await Promise.all([getTranslations("resources"), getLocale()]);
  const lang = toLang(locale);
  const Icon = articleIcon(a.slug);
  const back = a.kind === "post" ? { href: "/resources/blog", label: t("article.backBlog") } : { href: "/resources", label: t("article.back") };
  const more = newest(articles.filter((x) => x.slug !== a.slug && x.kind === a.kind)).slice(0, 2);
  let step = 0;

  return (
    <>
      <article className={cn(wrap, "py-12 lg:py-16")}>
        <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-primary">
          <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />{back.label}
        </Link>
        <header className="mt-8 grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="max-w-3xl">
            <p className="text-primary">{a.topic[lang]} · {t(`article.${a.kind}`)}</p>
            <h1 className="fy-rise mt-3 text-4xl font-semibold tracking-tight text-balance md:text-5xl">{a.title[lang]}</h1>
            <p className="mt-5 text-lg leading-relaxed text-muted">{a.summary[lang]}</p>
            <p className="mt-5 flex gap-3 text-sm text-muted">
              <time dateTime={a.date}>{t("article.published", { date: formatDate(a.date, locale) })}</time>
              <span aria-hidden="true">·</span>
              <span>{t("minutes", { n: readMinutes(a, lang) })}</span>
            </p>
          </div>
          <span aria-hidden="true" className="hidden size-36 place-items-center rounded-[2rem] bg-sky/60 text-primary lg:grid"><Icon className="size-16" strokeWidth={1.5} /></span>
        </header>

        <div className="mt-12 max-w-[68ch] border-t border-line pt-10 text-lg leading-relaxed">
          {a.body[lang].map((b, i) => {
            if ("h" in b) return <h2 key={i} className="mt-10 mb-4 text-2xl font-semibold first:mt-0">{b.h}</h2>;
            if ("p" in b) return <p key={i} className="mb-5">{b.p}</p>;
            if ("list" in b) return (
              <ul key={i} className="mb-6 grid gap-2.5">
                {b.list.map((item) => <li key={item} className="flex gap-3"><span aria-hidden="true" className="mt-3 size-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}
              </ul>
            );
            return (
              <ol key={i} className="mb-6 grid gap-3">
                {b.steps.map((item) => {
                  step += 1;
                  return (
                    <li key={item} className="flex gap-4 rounded-2xl border border-line bg-paper p-4">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-on-primary tabular-nums">{step}</span>
                      <span>{item}</span>
                    </li>
                  );
                })}
              </ol>
            );
          })}
          {a.next && (
            <Link href={a.next.href} className="mt-6 inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
              {a.next.label[lang]}<ArrowUpRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
          )}
        </div>
      </article>

      {more.length > 0 && (
        <section aria-labelledby="more-title" className="border-t border-line bg-paper py-16 md:py-20">
          <div className={wrap}>
            <h2 id="more-title" className="text-2xl font-semibold md:text-3xl">{t("article.more")}</h2>
            <ul className="mt-8 grid gap-5 md:grid-cols-2">
              {more.map((x) => <li key={x.slug}><ArticleCard a={x} lang={lang} locale={locale} minutesLabel={t("minutes", { n: "{n}" })} wide /></li>)}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
