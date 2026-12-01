"use client";

import { Bell, Check, ChevronsUpDown, Eye } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { DropdownMenu, Popover } from "radix-ui";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { chooseClinic } from "./actions";
import type { Role } from "./contract";
import { LanguageSwitch } from "./language-switch";
import { MobileNav } from "./mobile-nav";

export type Notice = { id: string; title: string; detail?: string; href: string };
export type ClinicOption = { id: string; name: string; city: string; role: Role };
const pop = "z-50 rounded-[20px] border border-line bg-paper p-2 shadow-[0_16px_40px_-16px_rgb(14_28_47/.45)]";
const round = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-paper transition-colors hover:bg-sky active:bg-sky";

export function Mono({ name, className }: { name: string; className?: string }) {
  // حروف الحالة الأولى. كلمة «عيادة» لا تميّز عيادة عن أخرى فتُتجاوز.
  const words = name.split(/\s+/).filter((w) => w !== "عيادة");
  return <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-sky font-semibold", className)}>{words[0]?.replace(/^ال(?=.)/, "")[0]}</span>;
}

export function Topbar({ clinics, current, user, notices }: { clinics: ClinicOption[]; current: string; user: string; notices: Notice[] }) {
  const t = useTranslations("app");
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const clinic = clinics.find((c) => c.id === current)!;
  const choose = (id: string) => {
    const form = new FormData();
    form.set("clinicId", id);
    start(() => chooseClinic(form));
  };
  return (
    <header className="flex flex-wrap items-center gap-2 px-4 pt-4 md:px-2 md:pt-2 lg:px-4">
      <MobileNav role={clinic.role} />
      <DropdownMenu.Root>
        <DropdownMenu.Trigger disabled={pending || clinics.length < 2} aria-label={`${t("top.switch")}: ${clinic.name}`} className={cn("flex h-14 min-w-0 flex-1 cursor-pointer sm:flex-none items-center gap-3 rounded-full bg-paper ps-2.5 pe-4 text-start transition-colors hover:bg-sky/60 disabled:cursor-default data-[state=open]:bg-sky", pending && "opacity-60")}>
          <Mono name={clinic.name} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-medium"><bdi>{clinic.name}</bdi></span>
            <span className="block truncate text-sm text-muted">{t(`role.${clinic.role}`)}</span>
          </span>
          {clinics.length > 1 && <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted" />}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="start" sideOffset={8} collisionPadding={16} className={cn(pop, "w-[min(22rem,calc(100vw-2rem))]")}>
            {clinics.map((c) => (
              <DropdownMenu.Item key={c.id} onSelect={() => c.id !== current && choose(c.id)} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-2.5 outline-none data-highlighted:bg-sky/60">
                <Mono name={c.name} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate"><bdi>{c.name}</bdi></span>
                  <span className="block text-sm text-muted">{t(`role.${c.role}`)}{t("alerts.join")}<bdi>{c.city}</bdi></span>
                </span>
                {c.id === current && <Check aria-label={t("choose.current")} className="size-5 shrink-0 text-primary" />}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <div className="flex w-full items-center gap-2 sm:ms-auto sm:w-auto">
        <LanguageSwitch className="me-auto" />
        <Link href="/workspace/website/preview" className="flex h-11 items-center gap-2.5 rounded-full bg-paper px-3 transition-colors hover:bg-sky active:bg-sky xl:px-5">
          <Eye aria-hidden className="size-5" strokeWidth={1.75} />
          <span className="sr-only xl:not-sr-only xl:whitespace-nowrap">{t("top.site")}</span>
        </Link>
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger aria-label={t("top.notices", { n: notices.length })} className={cn(round, "relative data-[state=open]:bg-sky")}>
            <Bell aria-hidden className="size-5" strokeWidth={1.75} />
            {notices.length > 0 && <span aria-hidden className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-xs text-paper tabular-nums">{notices.length}</span>}
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content align="end" sideOffset={8} collisionPadding={16} aria-label={t("top.noticesTitle")} className={cn(pop, "max-h-[var(--radix-popover-content-available-height)] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto")}>
              <p className="px-3 pt-2 pb-1 text-lg font-semibold">{t("top.noticesTitle")}</p>
              {notices.length === 0 ? <p className="px-3 py-3 text-muted">{t("top.noNotices")}</p> : (
                <ul>
                  {notices.map((n) => (
                    <li key={n.id}>
                      <Link href={n.href} onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-2.5 transition-colors hover:bg-sky/50 focus-visible:-outline-offset-2 active:bg-sky">
                        <span className="block">{n.title}</span>
                        {n.detail && <span className="block text-sm text-muted">{n.detail}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <span className="hidden items-center gap-3 ps-2 xl:flex">
          <Mono name={user} className="size-11 bg-good text-good-ink" />
          <bdi>{user}</bdi>
        </span>
      </div>
    </header>
  );
}
