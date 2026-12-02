"use client";

import { ChevronDown, Link2, Search, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { LegalToc } from "../legal/toc";

export type FaqItem = { id: string; q: string; a: string; link?: { href: string; label: string } };
export type FaqGroup = { id: string; title: string; items: FaqItem[] };

/** Lower-case and drop Arabic diacritics, so "تذكير" also finds "تذكيرٌ". */
const norm = (s: string) => s.toLocaleLowerCase().replace(/[ً-ْـ]/g, "");

/**
 * The FAQ list with a search box. Every question has its own address (/faq#billing-cancel),
 * so a team can send a patient or a colleague straight to one answer; opening that address opens the answer.
 */
export function FaqBrowser({ groups }: { groups: FaqGroup[] }) {
  const t = useTranslations("faq");
  const [query, setQuery] = useState("");
  const q = norm(query.trim());

  const shown = useMemo(
    () => (q ? groups.map((g) => ({ ...g, items: g.items.filter((i) => norm(`${i.q} ${i.a}`).includes(q)) })).filter((g) => g.items.length > 0) : groups),
    [groups, q],
  );
  const count = shown.reduce((n, g) => n + g.items.length, 0);

  useEffect(() => {
    const open = () => {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return (
    <div className="grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
      <div className="lg:col-span-2">
        <label htmlFor="faq-search" className="font-medium">{t("search")}</label>
        <div className="relative mt-3 max-w-xl">
          <Search className="pointer-events-none absolute inset-y-0 start-4 my-auto size-5 text-muted" aria-hidden="true" />
          <input
            id="faq-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchHint")}
            autoComplete="off"
            className="h-13 w-full rounded-2xl border border-line bg-paper ps-12 pe-12 text-base outline-none transition-shadow placeholder:text-muted focus:border-primary focus:ring-4 focus:ring-sky [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label={t("clear")} className="absolute inset-y-0 end-2 my-auto grid size-9 place-items-center rounded-xl text-muted hover:bg-ground hover:text-ink">
              <X className="size-4.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <p role="status" className="mt-3 min-h-6 text-sm text-muted">{q ? t("results", { n: count }) : ""}</p>
      </div>

      <aside>{!q && <LegalToc label={t("topics")} items={groups.map((g) => ({ id: g.id, label: g.title }))} />}</aside>

      <div className="grid max-w-[72ch] content-start gap-14">
        {shown.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line bg-paper p-6 text-muted">{t("empty", { q: query.trim() })}</p>
        )}
        {shown.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="scroll-mt-26">
            <h2 id={`${g.id}-title`} className="text-2xl font-semibold tracking-tight md:text-3xl">{g.title}</h2>
            <div className="mt-5 border-t border-line">
              {g.items.map((i) => (
                <details key={i.id} id={i.id} open={q ? true : undefined} className="group scroll-mt-26 border-b border-line">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
                    {i.q}
                    <ChevronDown className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="pb-6">
                    <p className="leading-relaxed text-muted">{i.a}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                      {i.link && (
                        <Link href={i.link.href} className="font-medium text-primary underline-offset-4 hover:underline">{i.link.label}</Link>
                      )}
                      <a href={`#${i.id}`} className="inline-flex items-center gap-1.5 text-muted hover:text-ink">
                        <Link2 className="size-4" aria-hidden="true" />
                        {t("permalink")}
                      </a>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
