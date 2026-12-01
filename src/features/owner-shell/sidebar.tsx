"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/ui/logo";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LinkPending } from "./link-pending";
import { navItems } from "./nav";
import { Preferences } from "./preferences";

const STEP_REM = 3; // ارتفاع العنصر 2.75rem + الفراغ 0.25rem

export function Sidebar({ active, collapsed, onToggle }: { active: number; collapsed: boolean; onToggle: () => void }) {
  const t = useTranslations();
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = t(collapsed ? "shell.expand" : "shell.collapse");

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "sticky top-4 hidden h-[calc(100dvh-2rem)] shrink-0 flex-col overflow-hidden rounded-3xl border border-line bg-paper transition-[width] duration-200 ease-calm lg:flex",
        collapsed ? "w-[4.625rem]" : "w-72",
      )}
    >
      <div className="flex h-20 shrink-0 items-center gap-3 px-4">
        <Logo className="size-10 shrink-0" />
        <div className={cn("leading-tight whitespace-nowrap", collapsed && "sr-only")}>
          <p className="text-lg font-semibold">Clinicsy</p>
          <p className="text-sm text-muted">{t("shell.area")}</p>
        </div>
      </div>

      <nav aria-label={t("shell.nav")} className="flex-1 overflow-x-hidden overflow-y-auto px-3 py-2 [scrollbar-width:thin]">
        <ul className="relative grid gap-1">
          {active >= 0 && (
            <li
              aria-hidden
              role="presentation"
              className="absolute inset-x-0 top-0 h-11 rounded-xl bg-sky transition-transform duration-200 ease-calm"
              style={{ transform: `translateY(${active * STEP_REM}rem)` }}
            />
          )}
          {navItems.map(({ id, href, icon: Icon }, i) => {
            const label = t(`nav.${id}.label`);
            return (
              <li key={id}>
                <Tooltip label={label} enabled={collapsed}>
                  <Link
                    href={href}
                    aria-current={i === active ? "page" : undefined}
                    className={cn(
                      "relative flex h-11 items-center gap-3.5 rounded-xl px-3.5 whitespace-nowrap transition-colors focus-visible:-outline-offset-2",
                      i === active ? "font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink active:bg-sky",
                    )}
                  >
                    <Icon aria-hidden className={cn("size-5 shrink-0", i === active && "text-primary")} strokeWidth={1.75} />
                    <span className={cn(collapsed && "sr-only")}>{label}</span>
                    <LinkPending />
                  </Link>
                </Tooltip>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="grid shrink-0 gap-1 border-t border-line p-3">
        <Preferences compact={collapsed} />
        <Tooltip label={toggleLabel} enabled={collapsed}>
          <button
            type="button"
            onClick={onToggle}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            className="flex h-11 cursor-pointer items-center gap-3.5 rounded-xl px-3.5 whitespace-nowrap text-muted transition-colors hover:bg-sky/50 hover:text-ink active:bg-sky"
          >
            <ToggleIcon aria-hidden className="size-5 shrink-0 rtl:-scale-x-100" strokeWidth={1.75} />
            {!collapsed && toggleLabel}
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}
