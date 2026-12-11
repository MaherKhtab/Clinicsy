import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { AuthShell } from "@/features/auth/auth-shell";
import { dirOf } from "@/i18n/config";
import { getPrefs } from "@/lib/prefs.server";

/** Sign-in pages in the theme of the public site. The server actions in ./actions.ts are unchanged. */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const [{ locale }, nav] = await Promise.all([getPrefs(), getTranslations("site.nav")]);
  return (
    <NextIntlClientProvider>
      <Providers dir={dirOf(locale)}>
        <div className="care contents">
          <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
          <AuthShell>{children}</AuthShell>
        </div>
      </Providers>
    </NextIntlClientProvider>
  );
}
