"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SIDEBAR, isActive, railFor, subActive, type SidebarId, type SidebarItem, type SubLink } from "./nav";

const ICONS = Object.fromEntries(SIDEBAR.map((e) => [e.id, e.icon])) as Record<SidebarId, (typeof SIDEBAR)[number]["icon"]>;
/** Same breakpoint as Tailwind's `lg`. */
const WIDE = "(min-width: 64rem)";

type Props = {
  base: string;
  items: SidebarItem[];
  labels: Partial<Record<SidebarId, string>>;
  /** Pages grouped under a section (see subLinks in ./nav), with their labels. Shown while the section is open. */
  subs: Partial<Record<SidebarId, SubLink[]>>;
  menuLabel: string;
  /** Logo + clinic name, rendered by the server layout. */
  top: ReactNode;
  /** Extra link under the list (platform admin). */
  extra?: { href: string; label: string };
  /** User, language, sign out. */
  bottom: ReactNode;
  /** The icon rail's top and bottom (logo, avatar), used while a page with its own sidebar is open. */
  railTop: ReactNode;
  railBottom: ReactNode;
  children: ReactNode;
};

/**
 * Frame of the clinic dashboard: the sidebar on wide screens, a top bar with a drawer below `lg`.
 * The open drawer is modal: focus moves into it, the page behind is inert, and it closes on a link,
 * Escape, the backdrop or the screen growing past `lg`; focus then returns to the menu button.
 */
export function SidebarFrame({ base, items, labels, subs, menuLabel, top, extra, bottom, railTop, railBottom, children }: Props) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (open) closeRef.current?.focus();
    else if (wasOpen.current && !window.matchMedia(WIDE).matches) menuRef.current?.focus();
    wasOpen.current = open;
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const wide = window.matchMedia(WIDE);
    const onWide = () => wide.matches && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const close = () => setOpen(false);
  const rail = railFor(pathname, base);
  // Dark sidebar: the Care palette's own dark values via color-scheme, soft 15px text, thin icons, a light press.
  const row = (active: boolean) => (active ? "bg-sky font-medium text-ink" : "font-normal text-ink/75 hover:bg-paper hover:text-ink");

  return (
    <div className="min-h-screen bg-ground font-sans text-ink lg:flex">
      <div inert={open || undefined} className="sticky top-0 z-30 flex items-center gap-3 border-b border-line/60 bg-ground px-4 py-3 text-ink [color-scheme:dark] lg:hidden">
        <button ref={menuRef} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="clinic-sidebar" aria-label={menuLabel}
          className="grid size-10 cursor-pointer place-items-center rounded-xl text-ink transition-[background-color,transform] duration-150 ease-out hover:bg-paper active:scale-[0.96]">
          <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">{top}</div>
      </div>

      {open && <div className="fixed inset-0 z-40 bg-[#0E1C2F]/50 lg:hidden" onClick={close} aria-hidden="true" />}

      <aside id="clinic-sidebar" role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label={open ? menuLabel : undefined}
        className={cn(
          "fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto overscroll-contain border-e border-line/50 bg-ground px-3 py-5 text-ink [color-scheme:dark] duration-200 ease-calm",
          // Visibility is delayed only when closing; when opening it must flip at once so focus can move in.
          open ? "transition-[translate]" : "transition-[translate,visibility]",
          "lg:sticky lg:top-0 lg:h-screen lg:max-w-none [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]",
          rail ? "lg:w-[4.5rem] lg:items-center lg:px-2" : "lg:w-64",
          // Only the phone drawer slides and hides (hidden = out of the tab order); on wide screens nothing may
          // move it (rtl: would win over lg:).
          !open && "max-lg:invisible max-lg:-translate-x-full max-lg:rtl:translate-x-full",
        )}>
        {rail && <div className="hidden lg:block">{railTop}</div>}
        <div className={cn("flex items-start gap-2", rail && "lg:hidden")}>
          <div className="min-w-0 flex-1">{top}</div>
          <button ref={closeRef} type="button" onClick={close} aria-label={menuLabel}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-paper hover:text-ink lg:hidden">
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="main" className={cn("mt-5", rail && "lg:w-full")}>
          <ul className="grid gap-0.5">
            {items.map((item) => {
              const Icon = ICONS[item.id];
              const active = isActive(item, pathname, base);
              const inner = active ? subs[item.id] ?? [] : [];
              const label = labels[item.id];
              return (
                <li key={item.id}>
                  <Link href={`${base}${item.path}`} onClick={close} aria-current={active && (!inner.length || rail) ? "page" : undefined} title={rail ? label : undefined}
                    className={cn("flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[15px] transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]",
                      rail && "lg:size-11 lg:justify-center lg:p-0", row(active))}>
                    <Icon strokeWidth={active ? 1.75 : 1.5} className={cn("size-[18px] shrink-0", active ? "text-primary" : "text-ink/60")} aria-hidden="true" />
                    <span className={cn("truncate", rail && "lg:sr-only")}>{label}</span>
                  </Link>
                  {inner.length > 0 && (
                    <ul className={cn("ms-[1.3rem] mt-0.5 mb-1 grid gap-px border-s border-line/60 ps-3", rail && "lg:hidden")}>
                      {inner.map((s) => {
                        const here = subActive(s, pathname, base, search);
                        return (
                          <li key={s.key}>
                            <Link href={`${base}${s.path}${s.query ? `?${s.query}` : ""}`} onClick={close} aria-current={here ? "page" : undefined}
                              className={cn("block rounded-lg px-3 py-1.5 text-[14px] transition-colors duration-150", here ? "font-medium text-primary" : "font-normal text-ink/65 hover:bg-paper hover:text-ink")}>
                              {s.label}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
            {extra && (
              <li className={cn(rail && "lg:hidden")}>
                <Link href={extra.href} onClick={close} className="mt-2 block rounded-lg px-3 py-2 text-[15px] text-primary transition-colors hover:bg-paper">{extra.label}</Link>
              </li>
            )}
          </ul>
        </nav>
        <div className={cn("mt-auto pt-6", rail && "lg:hidden")}>{bottom}</div>
        {rail && <div className="mt-auto hidden pt-6 lg:block">{railBottom}</div>}
      </aside>

      <main inert={open || undefined} className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}
