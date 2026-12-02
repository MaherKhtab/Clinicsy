import { ArrowUpRight, BadgeEuro, BookOpen, CircleHelp, Layers } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { cta, wrap } from "../home/ui";

const links = [
  ["services", "/services", Layers],
  ["pricing", "/pricing", BadgeEuro],
  ["resources", "/resources", BookOpen],
  ["faq", "/faq", CircleHelp],
] as const;

/** "Page not found": a large 404, a way home, the pages people usually look for, and a note for patients. */
export async function NotFoundPage() {
  const t = await getTranslations("notfound");
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  return (
    <div className={cn(wrap, "grid items-center gap-12 py-16 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16 lg:py-14")}>
      <div>
        <p aria-hidden="true" dir="ltr" className="fy-rise text-[7rem] leading-none font-semibold tracking-tighter text-primary/15 tabular-nums md:text-[11rem] rtl:text-end">404</p>
        <h1 className="fy-rise mt-2 text-4xl font-semibold tracking-tight text-balance md:text-5xl" style={step(1)}>{t("title")}</h1>
        <p className="fy-rise mt-5 max-w-[50ch] text-lg leading-relaxed text-muted" style={step(2)}>{t("text")}</p>
        <div className="fy-rise mt-8 flex flex-col gap-3 sm:flex-row" style={step(3)}>
          <Link href="/" className={cta("primary", "px-7")}>{t("home")}</Link>
          <Link href="/contact" className={cta("quiet", "px-7")}>{t("contact")}</Link>
        </div>
      </div>
      <div className="grid gap-4">
        <ul className="grid gap-3 sm:grid-cols-2">
          {links.map(([key, href, Icon]) => (
            <li key={key}>
              <Link href={href} className="group flex items-center gap-4 rounded-2xl border border-line bg-paper p-5 transition-[translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sky text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                <span className="flex-1 font-medium">{t(`links.${key}`)}</span>
                <ArrowUpRight className="size-4 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:text-primary rtl:-scale-x-100" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="rounded-2xl bg-sky/40 px-5 py-4 leading-relaxed">{t("patient")}</p>
      </div>
    </div>
  );
}
