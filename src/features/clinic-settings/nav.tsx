"use client";

import { ChevronDown, ChevronLeft, LayoutGrid, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { SETTINGS_ICONS } from "./icons";
import { filterSettings, type SettingsSectionId } from "./registry";

export type NavItem = { id: SettingsSectionId; label: string; desc: string; ready: boolean; href: string };
export type NavGroup = { id: string; label: string; items: NavItem[] };

/** Row look shared by the overview link and the sections: soft weight, thin icon, quiet hover, a light press. */
const row = "flex min-h-9 items-center gap-3 rounded-lg px-2.5 py-1.5 text-[15px] transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]";
const rowOff = "font-normal text-ink/75 hover:bg-paper hover:text-ink";
const rowOn = "bg-sky/70 font-medium text-ink";

/**
 * The settings sidebar: back link and title, a search field, then one flat list with thin icons (groups only
 * separated by a hairline), and the signed-in member at the bottom. Beside the main sidebar on wide screens,
 * folded above the page on narrow ones.
 */
export function SettingsNav({ groups, home, back, user, texts }: {
  groups: NavGroup[]; home: string; back: string; user: { name: string; email: string };
  texts: { title: string; back: string; placeholder: string; empty: string; soon: string; overview: string; sections: string };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const shown = useMemo(
    () => groups.map((g) => ({ ...g, items: filterSettings(g.items, q) })).filter((g) => g.items.length > 0),
    [groups, q],
  );
  const first = shown[0]?.items[0];
  const current = groups.flatMap((g) => g.items).find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  const search = (
    <form role="search" className="px-3" onSubmit={(e) => { e.preventDefault(); if (first) router.push(first.href); }}>
      <label className="relative block">
        <span className="sr-only">{texts.placeholder}</span>
        <Search aria-hidden strokeWidth={1.75} className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={texts.placeholder} autoComplete="off" data-testid="cs-search"
          className="h-10 w-full min-w-0 rounded-xl border border-line/60 bg-paper ps-9 pe-3 text-[14px] font-normal outline-none transition-[border-color,background-color,box-shadow] duration-150 placeholder:text-muted focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20" />
      </label>
    </form>
  );

  const list = (
    <nav aria-label={texts.title} className="min-w-0 px-2">
      <Link href={home} aria-current={pathname === home ? "page" : undefined} className={cn(row, pathname === home ? rowOn : rowOff)}>
        <LayoutGrid aria-hidden strokeWidth={1.5} className="size-[18px] shrink-0" />{texts.overview}
      </Link>
      {shown.length === 0 && <p className="px-2.5 py-3 text-[13px] text-muted" role="status">{texts.empty}</p>}
      {shown.map((g) => (
        <ul key={g.id} aria-label={g.label} className="mt-1.5 grid min-w-0 gap-px border-t border-line/70 pt-1.5">
          {g.items.map((i) => {
            const on = current?.id === i.id;
            const Icon = SETTINGS_ICONS[i.id];
            return (
              <li key={i.id} className="min-w-0">
                <Link href={i.href} aria-current={on ? "page" : undefined} data-testid={`cs-nav-${i.id}`} className={cn(row, on ? rowOn : rowOff)}>
                  <Icon aria-hidden strokeWidth={on ? 1.75 : 1.5} className={cn("size-[18px] shrink-0", on ? "text-primary" : "text-ink/60")} />
                  <span className="min-w-0 flex-1 leading-snug">{i.label}</span>
                  {!i.ready && <span title={texts.soon} className="size-2 shrink-0 rounded-full bg-amber-400"><span className="sr-only">{texts.soon}</span></span>}
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
    </nav>
  );

  const footer = (
    <div className="flex min-w-0 items-center gap-3 border-t border-line/70 px-4 py-3.5">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-good text-[13px] font-medium text-good-ink">{initials || "?"}</span>
      <span className="min-w-0">
        <bdi className="block truncate text-[14px] font-medium">{user.name}</bdi>
        <bdi dir="ltr" className="block truncate text-[12.5px] font-normal text-muted rtl:text-end">{user.email}</bdi>
      </span>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden min-w-0 lg:block" data-testid="cs-sidebar">
        <div className="flex h-dvh min-w-0 flex-col overflow-hidden border-e border-line/50 bg-ground text-ink [color-scheme:dark]">
          <div className="flex items-center gap-1.5 px-3 pt-5 pb-3">
            <Link href={back} aria-label={texts.back} className="grid size-8 place-items-center rounded-lg text-ink/70 transition-[background-color,transform] duration-150 ease-out hover:bg-paper active:scale-[0.94]">
              <ChevronLeft aria-hidden strokeWidth={1.75} className="size-5 rtl:rotate-180" />
            </Link>
            <h2 className="text-[16px] font-semibold">{texts.title}</h2>
          </div>
          {search}
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]">{list}</div>
          {footer}
        </div>
      </aside>
      <details className="group rounded-[20px] border border-line/40 bg-ground text-ink shadow-[0_12px_32px_-18px_rgb(14_28_47/.6)] [color-scheme:dark] lg:hidden" data-testid="cs-sidebar-folded">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
          <span>{texts.sections}{current && <span className="font-normal text-muted"> · {current.label}</span>}</span>
          <ChevronDown aria-hidden strokeWidth={1.75} className="size-5 text-muted transition-transform duration-200 ease-out group-open:rotate-180" />
        </summary>
        <div className="border-t border-line/70 pt-3 pb-2">{search}<div className="mt-3">{list}</div></div>
      </details>
    </>
  );
}
