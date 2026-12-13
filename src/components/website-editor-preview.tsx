"use client";

import { useEffect, useRef } from "react";
import { ClinicSite } from "@/components/site/clinic-site";
import type { Locale } from "@/modules/website/sections";
import type { PublicSite } from "@/modules/website/service";

/**
 * The visitor renderer inside a browser-like frame, for in-app previews (live editor, template preview).
 * Links never navigate; with `onPick`, clicking a section reports its id. Client-only because
 * ClinicSite's click capture can't be attached from a server component.
 */
export function SitePreview({ site, locale, activeId, onPick, title, hint, className }: {
  site: PublicSite;
  locale: Locale;
  activeId?: string;
  onPick?: (id: string) => void;
  title: string;
  hint?: string;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  // Keep the section being edited in view inside the frame (not the page).
  useEffect(() => {
    const box = scroller.current;
    const el = activeId ? box?.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(activeId)}"]`) : null;
    if (box && el) box.scrollTo({ top: el.offsetTop - 8, behavior: "smooth" });
  }, [activeId]);

  return (
    <div className={`overflow-hidden rounded-[20px] bg-paper shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] ${className ?? ""}`}>
      <div className="flex items-center gap-3 border-b border-field px-4 py-2.5 text-sm text-muted">
        <span aria-hidden className="flex gap-1.5"><i className="size-2.5 rounded-full bg-field" /><i className="size-2.5 rounded-full bg-field" /><i className="size-2.5 rounded-full bg-field" /></span>
        <span className="font-medium text-ink">{title}</span>
        {hint && <span className="ms-auto hidden truncate sm:inline">{hint}</span>}
      </div>
      <div ref={scroller} className="relative max-h-[calc(100dvh-8rem)] overflow-y-auto bg-white">
        <ClinicSite site={site} locale={locale} basePath="#" interactive={{ activeSectionId: activeId, onSectionClick: onPick }} />
      </div>
    </div>
  );
}
