"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SIDEBAR, isActive, type SidebarId, type SidebarItem } from "./nav";

const ICONS = Object.fromEntries(SIDEBAR.map((e) => [e.id, e.icon])) as Record<SidebarId, (typeof SIDEBAR)[number]["icon"]>;
/** Same breakpoint as Tailwind's `lg`. */
const WIDE = "(min-width: 64rem)";

type Props = {
  base: string;
  items: SidebarItem[];
  labels: Partial<Record<SidebarId, string>>;
  /** Pages grouped under a section (see subLinks in ./nav), with their labels. Shown while the section is open. */
  subs: Partial<Record<SidebarId, { path: string; label: string }[]>>;
  menuLabel: string;
  /** Logo + clinic name, rendered by the server layout. */
  top: ReactNode;
  /** Shown under the list (platform admin link). */
  extra?: ReactNode;
  /** User, language, sign out. */
  bottom: ReactNode;
  children: ReactNode;
};

/**
 * Frame of the clinic dashboard: the sidebar on wide screens, a top bar with a drawer below `lg`.
 * The open drawer is modal: focus moves into it, the page behind is inert, and it closes on a link,
 * Escape, the backdrop or the screen growing past `lg`; focus then returns to the menu button.
 */
export function SidebarFrame({ base, items, labels, subs, menuLabel, top, extra, bottom, children }: Props) {
  const pathname = usePathname();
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
  const row = (active: boolean) => (active ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink");

  return (
    <div className="min-h-screen bg-ground font-sans text-ink lg:flex">
      <div inert={open || undefined} className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-paper px-4 py-3 lg:hidden">
        <button ref={menuRef} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="clinic-sidebar" aria-label={menuLabel}
          className="grid size-10 cursor-pointer place-items-center rounded-xl text-ink transition-colors hover:bg-sky/50">
          <Menu className="size-5" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">{top}</div>
      </div>

      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={close} aria-hidden="true" />}

      <aside id="clinic-sidebar" role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label={open ? menuLabel : undefined}
        className={cn(
          "fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-e border-line bg-paper px-4 py-5 duration-200 ease-calm",
          // Visibility is delayed only when closing; when opening it must flip at once so focus can move in.
          open ? "transition-[translate]" : "transition-[translate,visibility]",
          "lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:max-w-none",
          // Only the phone drawer slides and hides (hidden = out of the tab order); on wide screens nothing may
          // move it (rtl: would win over lg:).
          !open && "max-lg:invisible max-lg:-translate-x-full max-lg:rtl:translate-x-full",
        )}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">{top}</div>
          <button ref={closeRef} type="button" onClick={close} aria-label={menuLabel}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-muted hover:bg-sky/50 hover:text-ink lg:hidden">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="main" className="mt-4">
          <ul className="grid gap-0.5">
            {items.map((item) => {
              const Icon = ICONS[item.id];
              const active = isActive(item, pathname, base);
              const inner = active ? subs[item.id] ?? [] : [];
              return (
                <li key={item.id}>
                  <Link href={`${base}${item.path}`} onClick={close} aria-current={active && !inner.length ? "page" : undefined}
                    className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors", row(active))}>
                    <Icon className={cn("size-5 shrink-0", active && "text-primary")} aria-hidden="true" />
                    <span className="truncate">{labels[item.id]}</span>
                  </Link>
                  {inner.length > 0 && (
                    <ul className="ms-6 mt-1 mb-1 grid gap-0.5 border-s border-line ps-3">
                      {inner.map((s) => {
                        const here = pathname === base + s.path || pathname.startsWith(`${base}${s.path}/`);
                        return (
                          <li key={s.path}>
                            <Link href={`${base}${s.path}`} onClick={close} aria-current={here ? "page" : undefined}
                              className={cn("block rounded-lg px-3 py-2 text-sm transition-colors", here ? "font-medium text-primary" : "text-muted hover:bg-sky/50 hover:text-ink")}>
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
            {extra}
          </ul>
        </nav>
        <div className="mt-auto pt-6">{bottom}</div>
      </aside>

      <main inert={open || undefined} className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}
