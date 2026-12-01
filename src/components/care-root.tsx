import { NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { dirOf } from "@/i18n/config";
import { getPrefs } from "@/lib/prefs.server";

/**
 * Wrapper of the new UI (/owner and /workspace): next-intl messages, Radix direction/tooltips,
 * and the `.care` marker that switches on the theme in src/styles/care.css.
 *
 * These pages still run on sample data (SQLite in .data/clinic-v1.sqlite, no login), see docs/FRONTEND.md.
 * So in production they are hidden unless ENABLE_DEMO_UI=1 is set explicitly.
 */
export async function CareRoot({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_UI !== "1") notFound();
  const { locale } = await getPrefs();
  return (
    <NextIntlClientProvider>
      <Providers dir={dirOf(locale)}>
        <div className="care contents">{children}</div>
      </Providers>
    </NextIntlClientProvider>
  );
}
