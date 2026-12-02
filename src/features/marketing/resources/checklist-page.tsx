import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { wrap } from "../home/ui";
import type { Checklist } from "./checklists";
import { PrintButton } from "./print-button";
import { toLang } from "./shared";

/**
 * /resources/checklists/[id]: a checklist laid out for paper. Header, footer and buttons are hidden
 * when printing (print: variants), so "Save as PDF" gives a clean A4 page.
 */
export async function ChecklistPage({ c, url }: { c: Checklist; url: string }) {
  const [t, locale] = await Promise.all([getTranslations("resources.checklist"), getLocale()]);
  const lang = toLang(locale);
  return (
    <div className={cn(wrap, "py-12 print:max-w-none print:p-0")}>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href="/resources" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-primary">
          <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />{t("back")}
        </Link>
        <PrintButton label={t("print")} />
      </div>
      <p className="mt-3 text-sm text-muted print:hidden">{t("hint")}</p>

      <article className="mt-8 rounded-3xl border border-line bg-paper p-8 md:p-12 print:mt-0 print:rounded-none print:border-0 print:p-0">
        <p className="font-semibold text-primary">Clinicsy</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">{c.title[lang]}</h1>
        <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted">{c.intro[lang]}</p>
        <div className="mt-10 grid gap-8 md:grid-cols-2 print:grid-cols-2 print:gap-6">
          {c.groups[lang].map((g) => (
            <section key={g.h} className="break-inside-avoid">
              <h2 className="border-b border-line pb-2 text-lg font-semibold">{g.h}</h2>
              <ul className="mt-4 grid gap-3">
                {g.items.map((item) => (
                  <li key={item} className="flex gap-3 leading-relaxed">
                    <span aria-hidden="true" className="mt-1 size-5 shrink-0 rounded-md border-2 border-ink/40" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p dir="ltr" className="mt-12 border-t border-line pt-4 text-sm text-muted rtl:text-end">{t("footer", { url })}</p>
      </article>
    </div>
  );
}
