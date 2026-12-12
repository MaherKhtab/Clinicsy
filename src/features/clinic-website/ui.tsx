import {
  Blocks, Building2, ChartColumn, CircleHelp, Eye, FileText, Globe, Image, LayoutTemplate, Layers, Map, Menu,
  MessageSquareQuote, Newspaper, Palette, PanelTop, PenLine, Search, Sofa, Stethoscope, Tags, UsersRound, type LucideIcon,
} from "lucide-react";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { button, field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SiteSection, SiteSectionId } from "./registry";
import type { SoonSpec } from "./soon";

export const SITE_ICONS: Record<SiteSectionId, LucideIcon> = {
  pages: FileText, navigation: Menu, media: Image, blog: Newspaper,
  themes: LayoutTemplate, editor: PenLine, colors: Palette, header: PanelTop, custom: Blocks,
  info: Building2, services: Stethoscope, doctors: UsersRound, departments: Layers, facilities: Sofa, testimonials: MessageSquareQuote, faqs: CircleHelp,
  domains: Globe, seo: Search, meta: Tags, sitemap: Map, analytics: ChartColumn, visibility: Eye,
};

export const panel = "min-w-0 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6";

export const SoonPill = ({ text }: { text: string }) => <span className="inline-flex shrink-0 items-center rounded-full bg-warn px-2.5 py-0.5 text-xs font-medium text-warn-ink">{text}</span>;
export const ReadyPill = ({ text }: { text: string }) => <span className="inline-flex shrink-0 items-center rounded-full bg-good px-2.5 py-0.5 text-xs font-medium text-good-ink">{text}</span>;

export function Panel({ title, aside, children, className }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn(panel, className)}>
      {(title || aside) && <div className="mb-4 flex flex-wrap items-center justify-between gap-3">{title && <h2 className="text-lg font-semibold">{title}</h2>}{aside}</div>}
      {children}
    </section>
  );
}

/** A section without a backend: its future form, every control disabled. */
export function SoonForm({ spec, label, note, soon }: { spec: SoonSpec; label: (key: string) => string; note: string; soon: string }) {
  const input = cn(field, "text-base opacity-60");
  return (
    <section className={panel} aria-disabled="true">
      <div className="mb-4 flex items-start gap-3 rounded-2xl bg-warn/40 px-4 py-3 text-warn-ink"><SoonPill text={soon} /><p className="text-sm">{note}</p></div>
      <fieldset disabled className="grid gap-4 sm:grid-cols-2">
        {spec.fields.map((f) => {
          const text = label(`f.${f.key}`);
          const wide = f.kind === "textarea" || f.kind === "file";
          if (f.kind === "toggle") return (
            <label key={f.key} className="flex min-h-11 cursor-not-allowed items-center justify-between gap-3 rounded-xl border border-field px-4 opacity-60 sm:col-span-2">
              {text}<span aria-hidden className="h-6 w-11 rounded-full bg-line" /><input type="checkbox" className="sr-only" />
            </label>
          );
          return (
            <label key={f.key} className={cn("grid min-w-0 gap-1 text-sm text-muted", wide && "sm:col-span-2")}>
              {text}
              {f.kind === "textarea" ? <textarea rows={3} placeholder={f.placeholder} dir={f.ltr ? "ltr" : undefined} className={cn(input, "h-auto py-2")} />
                : f.kind === "select" ? <select className={input}><option>—</option></select>
                : f.kind === "file" ? <span className="grid min-h-24 place-items-center rounded-2xl border-2 border-dashed border-field text-muted opacity-60"><Image aria-hidden className="size-6" /></span>
                : <input placeholder={f.placeholder} dir={f.ltr ? "ltr" : undefined} className={input} />}
            </label>
          );
        })}
        <div className="sm:col-span-2"><button type="button" className={button("primary", "rounded-full opacity-60")}>{label(`btn.${spec.button}`)}</button></div>
      </fieldset>
    </section>
  );
}

/** Tiles of website sections: icon, name, ready/soon, one line of description; each opens its own page. */
export function SectionTiles({ sections, base, t }: { sections: SiteSection[]; base: string; t: (key: string) => string }) {
  return (
    <ul className="grid gap-3 @min-[40rem]:grid-cols-2 @min-[64rem]:grid-cols-3">
      {sections.map((s) => {
        const Icon = SITE_ICONS[s.id];
        return (
          <li key={s.id}>
            <Link href={`${base}/website/${s.id}`} data-testid={`site-tile-${s.id}`} className="group flex h-full items-start gap-4 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[translate,background-color] hover:-translate-y-0.5 hover:bg-sky/40">
              <span className={s.ready ? "grid size-11 shrink-0 place-items-center rounded-2xl bg-sky text-primary" : "grid size-11 shrink-0 place-items-center rounded-2xl bg-ground text-muted"}><Icon aria-hidden className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-semibold">{t(`site.sec.${s.id}`)}{s.ready ? <ReadyPill text={t("site.ready")} /> : <SoonPill text={t("site.soon")} />}</span>
                <span className="mt-1 block text-sm text-muted">{t(`site.sec.${s.id}.desc`)}</span>
              </span>
              <ChevronLeft aria-hidden className="mt-3 size-5 shrink-0 text-muted ltr:-scale-x-100" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
