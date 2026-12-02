import { CalendarCheck, Globe, Languages, ListChecks, MousePointerClick, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { wrap } from "../home/ui";
import { readMinutes, type Article, type Lang } from "./articles";

/** One icon per article, drawn on its card in place of a photo. */
const icons: Record<string, LucideIcon> = {
  "first-setup": ListChecks,
  "own-domain": Globe,
  "booking-button": MousePointerClick,
  "team-roles": Users,
  "one-calendar": CalendarCheck,
  "patient-language": Languages,
};
export const articleIcon = (slug: string) => icons[slug] ?? ListChecks;

export const toLang = (locale: string): Lang => (locale === "ar" || locale === "de" ? locale : "en");
export const formatDate = (iso: string, locale: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));

/** Tabs between Resources and the Blog (the blog sits under Resources in the sitemap). */
export async function ResourcesNav({ current }: { current: "hub" | "blog" }) {
  const t = await getTranslations("resources.nav");
  const tabs = [["hub", "/resources"], ["blog", "/resources/blog"]] as const;
  return (
    <nav aria-label={t("label")} className="border-b border-line">
      <ul className={cn(wrap, "flex gap-1 py-2")}>
        {tabs.map(([key, href]) => (
          <li key={key}>
            <Link href={href} aria-current={key === current ? "page" : undefined} className={cn("block rounded-full px-4 py-2 text-sm transition-colors", key === current ? "bg-primary text-on-primary" : "text-muted hover:bg-paper hover:text-ink")}>
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Article card: a tinted tile with the article's icon, then topic, title, summary and reading time. */
export function ArticleCard({ a, lang, locale, minutesLabel, wide }: { a: Article; lang: Lang; locale: string; minutesLabel: string; wide?: boolean }) {
  const Icon = articleIcon(a.slug);
  return (
    <Link href={`/resources/${a.slug}`} className={cn("group flex h-full overflow-hidden rounded-3xl border border-line bg-paper transition-[translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary", wide ? "flex-col sm:flex-row" : "flex-col")}>
      <span aria-hidden="true" className={cn("grid shrink-0 place-items-center bg-sky/50 text-primary", wide ? "aspect-[16/9] sm:aspect-auto sm:w-48" : "aspect-[16/9]")}>
        <Icon className="size-12 transition-transform duration-300 group-hover:scale-110" strokeWidth={1.5} />
      </span>
      <span className="flex flex-1 flex-col p-6">
        <span className="text-sm text-primary">{a.topic[lang]}</span>
        <span className="mt-2 text-lg leading-snug font-semibold text-balance">{a.title[lang]}</span>
        <span className="mt-2 leading-relaxed text-muted">{a.summary[lang]}</span>
        <span className="mt-auto flex gap-3 pt-5 text-sm text-muted">
          <time dateTime={a.date}>{formatDate(a.date, locale)}</time>
          <span aria-hidden="true">·</span>
          <span>{minutesLabel.replace("{n}", String(readMinutes(a, lang)))}</span>
        </span>
      </span>
    </Link>
  );
}
