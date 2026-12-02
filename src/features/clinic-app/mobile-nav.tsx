"use client";

import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { Logo } from "@/components/ui/logo";
import { Preferences } from "@/features/owner-shell/preferences";
import type { Role } from "./contract";
import { NavTree } from "./nav-tree";

/** على الشاشات الضيقة: زر ظاهر دائماً يفتح القائمة الجانبية نفسها كاملة. */
export function MobileNav({ role }: { role: Role }) {
  const t = useTranslations("app.nav");
  const shell = useTranslations("shell");
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger aria-label={t("label")} className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-primary text-on-primary md:hidden">
        <Menu aria-hidden className="size-5" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#0E1C2F]/60 md:hidden" />
        <Dialog.Content aria-describedby={undefined} className="fy-drawer fixed inset-y-0 start-0 z-50 flex w-[min(20rem,88vw)] flex-col bg-paper md:hidden">
          <div className="flex h-18 shrink-0 items-center gap-3 px-4">
            <Logo className="size-10" />
            <Dialog.Title className="flex-1 text-xl font-semibold">Clinicsy</Dialog.Title>
            <Dialog.Close aria-label={shell("close")} className="grid size-11 cursor-pointer place-items-center rounded-full text-muted active:bg-sky"><X aria-hidden className="size-5" /></Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3"><NavTree prefix="drawer" role={role} onNavigate={() => setOpen(false)} /></div>
          <div className="shrink-0 border-t border-line/60 p-3"><Preferences /></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
