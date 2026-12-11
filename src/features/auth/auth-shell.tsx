import { CalendarCheck2, Check } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import { TRIAL_DAYS } from "@/modules/clinics/service";
import { LocaleMenu } from "./locale-menu";

const legal = [["imprint", "/legal#imprint"], ["privacy", "/legal#privacy"], ["terms", "/legal#terms"]] as const;

/**
 * Frame of /login, /signup, /forgot-password, /reset-password, /login/mfa and /verify-email:
 * the form on one side, on wide screens what the account opens on the other.
 */
export async function AuthShell({ children }: { children: ReactNode }) {
  const [t, footer, locale] = await Promise.all([getTranslations("auth"), getTranslations("site.footer"), getLocale()]);
  const link = "rounded-md underline-offset-4 transition-colors hover:text-ink hover:underline";
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 py-4 sm:px-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" aria-label={t("home")} className="flex items-center gap-2.5 rounded-xl text-lg font-semibold">
            <Logo className="size-9" />
            <span>Clinicsy</span>
          </Link>
          <Suspense fallback={null}>
            <LocaleMenu current={locale} label={t("language")} />
          </Suspense>
        </header>
        <main id="main" className="flex flex-1 items-center py-12">
          <div className="fy-enter mx-auto w-full max-w-md">{children}</div>
        </main>
        <footer className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          {legal.map(([key, href]) => <Link key={key} href={href} className={link}>{footer(key)}</Link>)}
        </footer>
      </div>
      <Aside />
    </div>
  );
}

async function Aside() {
  const t = await getTranslations("auth.side");
  const rows = t.raw("rows") as { time: string; name: string; service: string }[];
  return (
    <aside aria-labelledby="auth-side-title" className="relative hidden overflow-hidden border-s border-line bg-paper lg:flex lg:items-center">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--line)_1px,transparent_1.5px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_70%_60%_at_60%_70%,black,transparent)]" />
      <div className="relative mx-auto w-full max-w-lg px-10 py-16">
        <h2 id="auth-side-title" className="max-w-[20ch] text-4xl leading-tight font-semibold tracking-tight text-balance">{t("title")}</h2>
        <p className="mt-4 max-w-[46ch] text-lg leading-relaxed text-muted">{t("lead")}</p>
        <p className="mt-6 flex items-center gap-2 font-medium">
          <CalendarCheck2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
          {t("trial", { days: TRIAL_DAYS })}
        </p>
        <ul className="mt-6 grid gap-3">
          {(["site", "booking", "reminders"] as const).map((k) => (
            <li key={k} className="flex items-start gap-3">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-sky text-primary"><Check className="size-3.5" aria-hidden="true" /></span>
              {t(`points.${k}`)}
            </li>
          ))}
        </ul>
        <div aria-hidden="true" className="fy-enter mt-10 rounded-2xl border border-line bg-ground p-4 shadow-[0_30px_60px_-40px_color-mix(in_oklab,var(--ink)_60%,transparent)]" style={{ "--i": 4 } as React.CSSProperties}>
          <p className="px-1 text-sm font-semibold">{t("today")}</p>
          <ul className="mt-3 grid gap-2">
            {rows.map((r, i) => (
              <li key={r.time} className="flex items-center gap-3 rounded-xl bg-paper px-3 py-2.5">
                <span dir="ltr" className="w-12 text-sm font-medium tabular-nums">{r.time}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-muted">{r.service}</span>
                </span>
                <span className={i === 1 ? "rounded-full bg-sky px-2.5 py-1 text-xs font-medium text-ink" : "rounded-full bg-good px-2.5 py-1 text-xs font-medium text-good-ink"}>
                  {i === 1 ? t("new") : t("confirmed")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  );
}
