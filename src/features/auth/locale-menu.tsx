"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { setLocaleAction } from "@/app/(auth)/actions";
import { cn } from "@/lib/utils";

const LABELS = { ar: "العربية", de: "Deutsch", en: "English" } as const;

/** Language buttons: setLocaleAction stores the shared clinicsy_locale cookie and returns to this page. */
export function LocaleMenu({ current, label }: { current: string; label: string }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  return (
    <form action={setLocaleAction} aria-label={label} className="flex items-center gap-1 text-sm">
      <input type="hidden" name="next" value={query ? `${path}?${query}` : path} />
      {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((l) => (
        <button
          key={l}
          type="submit"
          name="locale"
          value={l}
          lang={l}
          aria-pressed={l === current}
          className={cn(
            "min-h-11 cursor-pointer rounded-lg px-3 transition-colors",
            l === current ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink",
          )}
        >
          {LABELS[l]}
        </button>
      ))}
    </form>
  );
}
