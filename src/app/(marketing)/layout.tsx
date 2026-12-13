import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { dirOf } from "@/i18n/config";
import { getPrefs } from "@/lib/prefs.server";
import "@/styles/lagoon.css";

/**
 * The public Clinicsy marketing site (the platform's own pages, not a clinic's site under /site/[slug]).
 * Same components and translations as the new UI, in the Lagoon colours (src/styles/lagoon.css), and public: no ENABLE_DEMO_UI gate like <CareRoot>.
 */
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const { locale } = await getPrefs();
  return (
    <NextIntlClientProvider>
      <Providers dir={dirOf(locale)}>
        <div className="care lagoon contents">{children}</div>
      </Providers>
    </NextIntlClientProvider>
  );
}
