import type { Metadata } from "next";
import "./globals.css";
import { getI18n } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Clinicsy",
  description: "Clinic websites, online booking and scheduling",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir } = await getI18n();
  return (
    <html lang={locale} dir={dir}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
