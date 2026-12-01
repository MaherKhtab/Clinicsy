import type { Metadata, Viewport } from "next";
import { Readex_Pro } from "next/font/google";
import "./globals.css";
import { getI18n } from "@/lib/i18n/server";
import { getPrefs } from "@/lib/prefs.server";

// The new UI's font (Arabic + Latin + German). Only used inside <CareRoot> pages, so it is not preloaded elsewhere.
const font = Readex_Pro({ subsets: ["arabic", "latin"], variable: "--font-app", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "Clinicsy",
  description: "Clinic websites, online booking and scheduling",
};

export const viewport: Viewport = { viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // One language for both UIs: the clinicsy_locale cookie, then the browser, then German.
  const [{ locale, dir }, { theme }] = await Promise.all([getI18n(), getPrefs()]);
  return (
    // data-theme is read only by the new UI (src/styles/care.css); the backend pages ignore it.
    <html lang={locale} dir={dir} data-theme={theme} className={font.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
