import Link from "next/link";
import { useTranslations } from "next-intl";
import { LinkPending } from "@/features/owner-shell/link-pending";
import { cn } from "@/lib/utils";
import { ranges, type Range } from "./contract";

export function RangePicker({ value }: { value: Range }) {
  const t = useTranslations("overview.range");
  return (
    <nav aria-label={t("label")} className="flex w-full rounded-xl bg-paper p-1 sm:w-auto">
      {ranges.map((range) => (
        <Link
          key={range}
          href={range === "30d" ? "/owner" : `/owner?range=${range}`}
          scroll={false}
          aria-current={range === value ? "true" : undefined}
          className={cn(
            "relative flex h-11 flex-1 items-center justify-center rounded-lg px-2 sm:px-4 whitespace-nowrap transition-colors",
            range === value ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink active:bg-sky",
          )}
        >
          {t(range)}
          <span className="absolute inset-x-0 bottom-3 flex"><LinkPending /></span>
        </Link>
      ))}
    </nav>
  );
}
