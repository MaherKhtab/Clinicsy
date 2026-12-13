"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { field } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A filter select applied on change (no apply button); each option carries its full link. */
export function SelectNav({ label, value, options }: { label: string; value: string; options: { href: string; value: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className={cn("grid min-w-0 gap-1 text-sm text-muted transition-opacity sm:w-64", pending && "opacity-60")}>
      {label}
      <select value={value} aria-busy={pending} onChange={(e) => { const o = options.find((x) => x.value === e.target.value); if (o) start(() => router.replace(o.href, { scroll: false })); }} className={cn(field, "select-arrow text-base text-ink")}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
