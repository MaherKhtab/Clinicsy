"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { DropdownMenu } from "radix-ui";

/** روابط فقط. لا إجراء خطر بضغطة واحدة من الجدول. */
export function RowMenu({ id, name }: { id: string; name: string }) {
  const t = useTranslations("clinics.row");
  const items = [["open", ""], ["billing", "/billing"], ["state", "/state"]] as const;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label={t("menu", { name })} className="grid size-11 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-sky/50 hover:text-ink data-[state=open]:bg-sky">
        <Ellipsis aria-hidden className="size-5" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} collisionPadding={16} className="z-50 min-w-52 rounded-2xl border border-line bg-paper p-1.5 shadow-[0_16px_40px_-16px_rgb(14_28_47/.45)]">
          {items.map(([key, path]) => (
            <DropdownMenu.Item key={key} asChild>
              <Link href={`/owner/clinics/${id}${path}`} className="flex min-h-11 items-center rounded-xl px-3 outline-none data-highlighted:bg-sky">{t(key)}</Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
