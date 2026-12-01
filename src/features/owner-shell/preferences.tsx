"use client";

import { Languages, SunMoon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { localeNames, locales, type Locale } from "@/i18n/config";
import { savePref } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const control = "rounded-xl text-muted transition-colors hover:bg-sky/50 hover:text-ink active:bg-sky";

export function Preferences({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("shell");
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();

  const changeLocale = (next: Locale) => {
    savePref("locale", next);
    start(() => router.refresh());
  };

  const toggleTheme = () => {
    const root = document.documentElement;
    const current = root.dataset.theme;
    const dark = current === "dark" || (current !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    root.dataset.theme = next;
    savePref("theme", next);
  };

  return (
    <div className={cn("flex gap-1", compact && "flex-col")}>
      <div
        className={cn(
          control,
          "relative flex h-11 flex-1 items-center has-focus-visible:outline-2 has-focus-visible:outline-primary",
          compact && "flex-none",
          pending && "opacity-60",
        )}
      >
        <Languages aria-hidden className="pointer-events-none absolute start-3.5 size-5" strokeWidth={1.75} />
        <select
          aria-label={t("language")}
          title={t("language")}
          value={locale}
          disabled={pending}
          onChange={(e) => changeLocale(e.target.value as Locale)}
          className={cn("size-full cursor-pointer appearance-none rounded-xl bg-transparent ps-12 outline-none", compact && "opacity-0")}
        >
          {locales.map((l) => (
            <option key={l} value={l} lang={l}>
              {localeNames[l]}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={t("theme")}
        title={t("theme")}
        className={cn(control, "grid h-11 w-12 shrink-0 cursor-pointer place-items-center")}
      >
        <SunMoon aria-hidden className="size-5" strokeWidth={1.75} />
      </button>
    </div>
  );
}
