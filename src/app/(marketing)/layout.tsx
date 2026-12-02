import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { dirOf } from "@/i18n/config";
import { getPrefs } from "@/lib/prefs.server";

/**
 * The public Clinicsy marketing site (the platform's own pages, not a clinic's site under /site/[slug]).
 * Same theme and translations as the new UI, but public: no ENABLE_DEMO_UI gate like <CareRoot>.
 */
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const { locale } = await getPrefs();
  return (
    <NextIntlClientProvider>
      <Providers dir={dirOf(locale)}>
        <div className="care contents">{children}</div>
      </Providers>
    </NextIntlClientProvider>
  );
}
