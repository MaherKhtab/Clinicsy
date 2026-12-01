import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { button } from "./button";

export function Pager({ page, pages, to, number }: { page: number; pages: number; to: (page: number) => string; number: (n: number) => string }) {
  const t = useTranslations("clinics.pages");
  if (pages <= 1) return null;
  const link = (target: number, disabled: boolean, children: ReactNode) => {
    const look = button("quiet", "px-3 sm:px-4");
    return disabled ? <span aria-disabled="true" className={cn(look, "cursor-not-allowed opacity-45 hover:bg-transparent")}>{children}</span> : <Link href={to(target)} className={look}>{children}</Link>;
  };
  return (
    <nav aria-label={t("label")} className="mt-4 flex items-center justify-between gap-3 border-t border-line/50 pt-4">
      {link(page - 1, page === 1, <><ChevronRight aria-hidden className="size-5 ltr:-scale-x-100" />{t("prev")}</>)}
      <span className="text-center text-sm text-muted">{t("at", { page: number(page), pages: number(pages) })}</span>
      {link(page + 1, page === pages, <>{t("next")}<ChevronLeft aria-hidden className="size-5 ltr:-scale-x-100" /></>)}
    </nav>
  );
}
