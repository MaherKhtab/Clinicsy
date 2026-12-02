"use client";

import { Ellipsis, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { LinkPending } from "./link-pending";
import { navItems } from "./nav";
import { Preferences } from "./preferences";

const [overview, clinics, billing] = navItems;
const shortcuts = [
  { ...overview, label: "nav.overview.label" },
  { ...clinics, label: "nav.clinics.short" },
  { ...billing, label: "nav.billing.short" },
] as const;

const cell = (on: boolean) =>
  cn(
    "relative flex h-14 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-xs transition-colors active:bg-sky",
    on ? "bg-sky font-medium text-ink" : "text-muted",
  );

export function MobileNav({ active }: { active: number }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const inMore = active >= shortcuts.length;

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <nav
        aria-label={t("shell.nav")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {shortcuts.map(({ id, href, icon: Icon, label }, i) => (
            <li key={id}>
              <Link href={href} aria-current={i === active ? "page" : undefined} className={cell(i === active)}>
                <Icon aria-hidden className={cn("size-5", i === active && "text-primary")} strokeWidth={1.75} />
                {t(label)}
                <LinkPending />
              </Link>
            </li>
          ))}
          <li>
            <Dialog.Trigger className={cell(inMore)}>
              <Ellipsis aria-hidden className={cn("size-5", inMore && "text-primary")} strokeWidth={1.75} />
              {t("shell.more")}
            </Dialog.Trigger>
          </li>
        </ul>
      </nav>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#0E1C2F]/60 lg:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          className="sheet-motion fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-3xl bg-paper p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden"
        >
          <div className="mb-2 flex items-center justify-between ps-3.5">
            <Dialog.Title className="text-lg font-semibold">{t("shell.allSections")}</Dialog.Title>
            <Dialog.Close aria-label={t("shell.close")} className="grid size-11 cursor-pointer place-items-center rounded-xl text-muted active:bg-sky">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <ul className="grid gap-1">
            {navItems.map(({ id, href, icon: Icon }, i) => (
              <li key={id}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={i === active ? "page" : undefined}
                  className={cn("flex h-12 items-center gap-3.5 rounded-xl px-3.5", i === active ? "bg-sky font-medium" : "text-muted active:bg-sky")}
                >
                  <Icon aria-hidden className={cn("size-5 shrink-0", i === active && "text-primary")} strokeWidth={1.75} />
                  {t(`nav.${id}.label`)}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-line pt-3">
            <Preferences />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
