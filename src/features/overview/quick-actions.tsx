"use client";

import { Building2, ChevronDown, CreditCard, LifeBuoy, Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Popover } from "radix-ui";
import { useState } from "react";

export type QuickItem = { href: string; title: string; detail: string };
const icons = { clinic: Building2, subscription: CreditCard, ticket: LifeBuoy };
type Kind = keyof typeof icons;

function Finder({ kind, items }: { kind: Kind; items: QuickItem[] }) {
  const t = useTranslations("overview.quick");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const Icon = icons[kind];
  const needle = query.trim().toLocaleLowerCase();
  const found = items.filter((i) => `${i.title} ${i.detail}`.toLocaleLowerCase().includes(needle));
  const hint = t(kind === "ticket" ? "findTicket" : "findClinic");

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuery("");
      }}
    >
      <Popover.Trigger className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-field px-4 transition-colors hover:bg-sky/50 active:bg-sky data-[state=open]:bg-sky">
        <Icon aria-hidden className="size-5 text-primary" strokeWidth={1.75} />
        {t(kind)}
        <ChevronDown aria-hidden className="ms-auto size-4 text-muted" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t(kind)}
          align="start"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-2xl border border-line bg-paper p-2 shadow-[0_16px_40px_-16px_rgb(14_28_47/.45)]"
        >
          <label className="relative mb-2 block">
            <span className="sr-only">{hint}</span>
            <Search aria-hidden className="absolute start-3 top-3 size-5 text-muted" strokeWidth={1.75} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={hint}
              className="h-11 w-full rounded-xl border border-field bg-transparent ps-11 pe-3 placeholder:text-muted focus-visible:-outline-offset-1 [&::-webkit-search-cancel-button]:hidden"
            />
          </label>
          <ul className="overflow-y-auto">
            {found.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 hover:bg-sky/50 focus-visible:-outline-offset-2 active:bg-sky">
                  <span className="block"><bdi>{item.title}</bdi></span>
                  <span className="block text-sm text-muted"><bdi>{item.detail}</bdi></span>
                </Link>
              </li>
            ))}
          </ul>
          <p role="status" className={found.length ? "sr-only" : "px-3 py-4 text-muted"}>{found.length ? "" : t("none")}</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function QuickActions({ items }: { items: Record<Kind, QuickItem[]> }) {
  const t = useTranslations("overview.quick");
  return (
    <div role="group" aria-label={t("label")} className="grid gap-2 sm:flex sm:flex-wrap">
      {(Object.keys(icons) as Kind[]).map((kind) => (
        <Finder key={kind} kind={kind} items={items[kind]} />
      ))}
    </div>
  );
}
