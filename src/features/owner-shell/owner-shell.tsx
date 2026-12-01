"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { savePref } from "@/lib/prefs";
import { Notices } from "@/components/ui/notices";
import { MobileNav } from "./mobile-nav";
import { activeIndex } from "./nav";
import { Sidebar } from "./sidebar";

export function OwnerShell({ initialCollapsed, children }: { initialCollapsed: boolean; children: ReactNode }) {
  const t = useTranslations("shell");
  const active = activeIndex(usePathname());
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggle = () => {
    savePref("sidebar", collapsed ? "open" : "collapsed");
    setCollapsed(!collapsed);
  };

  return (
    <div className="lg:flex lg:gap-4 lg:p-4">
      <a href="#content" className="fixed start-4 -top-20 z-50 rounded-lg bg-ink px-4 py-2 text-ground focus:top-4">
        {t("skip")}
      </a>
      <Sidebar active={active} collapsed={collapsed} onToggle={toggle} />
      <main id="content" tabIndex={-1} className="min-w-0 flex-1 px-5 pt-8 pb-32 outline-none lg:px-8 lg:pt-6 lg:pb-8">
        {children}
      </main>
      <MobileNav active={active} />
      <Notices />
    </div>
  );
}
