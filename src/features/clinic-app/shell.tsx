"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import type { Role } from "./contract";
import { NavTree } from "./nav-tree";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Motion } from "@/components/ui/fernly";
import { Logo } from "@/components/ui/logo";
import { Tooltip } from "@/components/ui/tooltip";
import { Preferences } from "@/features/owner-shell/preferences";
import { savePref } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const Notify = createContext<(message: string, tone?: "good" | "bad") => void>(() => {});
export const useNotify = () => useContext(Notify);

function Sidebar({ role, collapsed, onToggle }: { role: Role; collapsed: boolean; onToggle: () => void }) {
  const shell = useTranslations("shell");
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = shell(collapsed ? "expand" : "collapse");
  return (
    <aside
      data-collapsed={collapsed}
      className={cn("sticky top-4 hidden h-[calc(100dvh-2rem)] shrink-0 flex-col overflow-hidden rounded-[20px] bg-paper shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[width] duration-200 ease-calm md:flex", collapsed ? "w-[4.625rem]" : "w-64 xl:w-72")}
    >
      <Link href="/workspace/dashboard" className="flex h-20 shrink-0 items-center gap-3 px-4 focus-visible:-outline-offset-4">
        <Logo className="size-10 shrink-0" />
        <span className={cn("text-xl font-semibold", collapsed && "sr-only")}>Clinicsy</span>
      </Link>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 pb-2 [scrollbar-width:thin]"><NavTree prefix="side" role={role} collapsed={collapsed} /></div>
      <div className="grid shrink-0 gap-1 border-t border-line/60 p-3">
        <Preferences compact={collapsed} />
        <Tooltip label={toggleLabel} enabled={collapsed}>
          <button type="button" onClick={onToggle} aria-label={toggleLabel} aria-expanded={!collapsed} className="flex h-11 cursor-pointer items-center gap-3.5 rounded-xl px-3.5 whitespace-nowrap text-muted transition-colors hover:bg-sky/50 hover:text-ink active:bg-sky">
            <Toggle aria-hidden className="size-5 shrink-0 rtl:-scale-x-100" strokeWidth={1.75} />
            {!collapsed && toggleLabel}
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}

export function ClinicShell({ role, initialCollapsed, topbar, children }: { role: Role; initialCollapsed: boolean; topbar: ReactNode; children: ReactNode }) {
  const shell = useTranslations("shell");
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [toast, setToast] = useState<{ message: string; tone: "good" | "bad"; n: number } | null>(null);
  const timer = useRef<number>(undefined);
  const notify = useCallback((message: string, tone: "good" | "bad" = "good") => {
    window.clearTimeout(timer.current);
    setToast((prev) => ({ message, tone, n: (prev?.n ?? 0) + 1 }));
    timer.current = window.setTimeout(() => setToast(null), 6000);
  }, []);
  const toggle = () => {
    savePref("sidebar", collapsed ? "open" : "collapsed");
    setCollapsed(!collapsed);
  };

  return (
    <Motion>
      <Notify value={notify}>
        <div className="md:flex md:gap-3 md:p-3 lg:gap-4 lg:p-4">
          <a href="#content" className="fixed start-4 -top-20 z-50 rounded-lg bg-ink px-4 py-2 text-ground focus:top-4">{shell("skip")}</a>
          <Sidebar role={role} collapsed={collapsed} onToggle={toggle} />
          <div className="min-w-0 flex-1">
            {topbar}
            <main id="content" tabIndex={-1} className="px-4 pt-6 pb-10 outline-none md:px-2 lg:px-4">{children}</main>
          </div>
        </div>
        <div role="status" className="pointer-events-none fixed inset-x-4 bottom-8 z-50 flex justify-center">
          <AnimatePresence>
            {toast && (
              <motion.p key={toast.n} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.2 }} className={cn("flex items-center gap-2.5 rounded-2xl px-5 py-3 shadow-[0_16px_40px_-16px_rgb(14_28_47/.45)]", toast.tone === "good" ? "bg-good text-good-ink" : "bg-bad text-bad-ink")}>
                {toast.tone === "good" && <Check aria-hidden className="size-5 shrink-0" />}
                {toast.message}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </Notify>
    </Motion>
  );
}
