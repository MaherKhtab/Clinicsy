"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { button } from "@/components/ui/button";
import { LanguageSwitch } from "@/features/clinic-app/language-switch";

type Item = { href: string; label: string };

/** القائمة على الشاشات الصغيرة: روابط الصفحة، اللغة، وأزرار الحساب. */
export function MobileMenu({ labels, links, actions }: { labels: { menu: string; close: string; nav: string }; links: Item[]; actions: (Item & { primary?: boolean })[] }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger aria-label={labels.menu} className="grid size-11 cursor-pointer place-items-center rounded-xl border border-line hover:bg-sky/60 md:hidden">
        <Menu className="size-5" aria-hidden="true" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/30" />
        <Dialog.Content aria-describedby={undefined} className="sheet-motion fixed inset-x-0 top-0 z-50 rounded-b-3xl border-b border-line bg-ground p-5 pb-7 text-ink">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-semibold">{labels.nav}</Dialog.Title>
            <Dialog.Close aria-label={labels.close} className="grid size-11 cursor-pointer place-items-center rounded-xl border border-line hover:bg-sky/60">
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <nav aria-label={labels.nav} className="mt-4">
            <ul className="divide-y divide-line border-y border-line">
              {links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} onClick={close} className="block py-3.5 text-lg">{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <LanguageSwitch className="mt-5 w-fit border border-line" />
          <div className="mt-5 grid gap-2">
            {actions.map((a) => (
              <Link key={a.href} href={a.href} onClick={close} className={button(a.primary ? "primary" : "quiet")}>{a.label}</Link>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
