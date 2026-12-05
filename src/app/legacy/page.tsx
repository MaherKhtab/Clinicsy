import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { getCurrentUser } from "@/modules/auth/session";

export const dynamic = "force-dynamic";

/** The pre-marketing landing page from origin/main, kept at /legacy; "/" is src/app/(marketing)/page.tsx. */
export const metadata = { robots: { index: false } };

export default async function Landing() {
  const { t, locale } = await getI18n();
  const user = await getCurrentUser();
  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50 to-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between p-6">
        <span className="text-xl font-bold text-teal-800">{t("app.name")}</span>
        <div className="flex items-center gap-3">
          <LocaleSwitcher current={locale} />
          {user ? <Link href="/app" className="btn-primary">{t("nav.overview")}</Link> : <Link href="/login" className="btn-secondary">{t("auth.login")}</Link>}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-16 text-center">
        <h1 className="text-4xl font-bold text-slate-900">{t("app.tagline")}</h1>
        <Link href="/signup" className="btn-primary mt-8 px-8 py-3 text-base">{t("landing.cta")}</Link>
        <div className="mt-16 grid gap-6 text-start md:grid-cols-3">
          {(["landing.f1", "landing.f2", "landing.f3"] as const).map((k) => <div key={k} className="card">{t(k)}</div>)}
        </div>
      </main>
    </div>
  );
}
