import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { wrap } from "../home/ui";

export const servicePages = [
  ["hub", "/services"],
  ["consultations", "/services/consultations"],
  ["integration", "/services/integration"],
  ["support", "/services/support"],
] as const;
export type ServicePage = (typeof servicePages)[number][0];

/** Tabs between Services and its three pages (Support, Software Integration, Consultations in the sitemap). */
export async function ServicesNav({ current }: { current: ServicePage }) {
  const t = await getTranslations("services.nav");
  return (
    <nav aria-label={t("label")} className="border-b border-line">
      <ul className={cn(wrap, "flex gap-1 overflow-x-auto py-2")}>
        {servicePages.map(([key, href]) => (
          <li key={key} className="shrink-0">
            <Link
              href={href}
              aria-current={key === current ? "page" : undefined}
              className={cn("block rounded-full px-4 py-2 text-sm transition-colors", key === current ? "bg-primary text-on-primary" : "text-muted hover:bg-paper hover:text-ink")}
            >
              {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PageHead({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  return (
    <header className={cn(wrap, "py-14 lg:py-20")}>
      <h1 className="fy-rise max-w-[20ch] text-4xl font-semibold tracking-tight text-balance md:text-6xl">{title}</h1>
      <p className="fy-rise mt-5 max-w-[60ch] text-lg leading-relaxed text-muted" style={step(1)}>{lead}</p>
      {children && <div className="fy-rise mt-8" style={step(2)}>{children}</div>}
    </header>
  );
}

/** Questions that open in place (native details, so they work without JavaScript). */
export function Questions({ items }: { items: { id: string; q: string; a: string; link?: { href: string; label: string }; extra?: { href: string; label: string } }[] }) {
  return (
    <div className="divide-y divide-line rounded-3xl border border-line bg-paper">
      {items.map((it) => (
        <details key={it.id} className="group px-6 py-1 md:px-8">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
            {it.q}
            <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="max-w-[64ch] pb-5 leading-relaxed text-muted">
            {it.a}
            {it.link && <> <Link href={it.link.href} className="font-medium text-primary underline-offset-4 hover:underline">{it.link.label}</Link></>}
            {it.extra && <> · <Link href={it.extra.href} className="font-medium text-primary underline-offset-4 hover:underline">{it.extra.label}</Link></>}
          </p>
        </details>
      ))}
    </div>
  );
}

export const h2 = "text-3xl font-semibold tracking-tight text-balance md:text-4xl";
