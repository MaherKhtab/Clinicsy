"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { LinkPending } from "@/features/owner-shell/link-pending";
import { cn } from "@/lib/utils";
import { tabs, type Tab } from "./tabs";

/** كل تبويب رابط مستقل: يمكن مشاركته والرجوع إليه. على الهاتف شريط يبدأ من التبويب الحالي. */
export function TabNav({ id, current }: { id: string; current: Tab }) {
  const t = useTranslations("clinics");
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = strip.current;
    const link = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !link) return;
    const a = nav.getBoundingClientRect();
    const b = link.getBoundingClientRect();
    nav.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2);
  }, [current]);
  return (
    <nav ref={strip} aria-label={t("detail.tabs")} className="-mx-5 flex gap-1 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:rounded-xl sm:bg-paper sm:px-1">
      {tabs.map((tab) => (
        <Link
          key={tab}
          href={`/owner/clinics/${id}${tab === "overview" ? "" : `/${tab}`}`}
          scroll={false}
          aria-current={tab === current ? "page" : undefined}
          className={cn(
            "relative flex min-h-11 shrink-0 items-center rounded-lg px-4 whitespace-nowrap transition-colors focus-visible:-outline-offset-2",
            tab === current ? "bg-sky font-medium text-ink" : "bg-paper text-muted hover:bg-sky/50 hover:text-ink active:bg-sky",
          )}
        >
          {t(`tab.${tab}`)}
          <span className="absolute inset-x-0 bottom-2 flex"><LinkPending /></span>
        </Link>
      ))}
    </nav>
  );
}
