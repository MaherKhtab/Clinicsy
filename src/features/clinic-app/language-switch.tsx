"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { localeNames, locales } from "@/i18n/config";
import { savePref } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const short = { ar: "ع", en: "EN", de: "DE" };

/** اللغات الثلاث ظاهرة دائماً، بضغطة واحدة. */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations("shell");
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label={t("language")} className={cn("flex shrink-0 rounded-full bg-paper", pending && "opacity-60", className)}>
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-label={localeNames[l]}
          title={localeNames[l]}
          aria-pressed={l === locale}
          disabled={pending}
          onClick={() => {
            savePref("locale", l);
            start(() => router.refresh());
          }}
          className={cn("grid size-11 cursor-pointer place-items-center rounded-full transition-colors", l === locale ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky hover:text-ink")}
        >
          {short[l]}
        </button>
      ))}
    </div>
  );
}
