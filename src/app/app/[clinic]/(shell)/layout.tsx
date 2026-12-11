import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { getClinicContext, requireUser } from "@/modules/auth/session";
import type { Permission } from "@/modules/rbac/permissions";
import { can } from "@/modules/rbac/policy";
import type { DictKey, Locale } from "@/lib/i18n/dictionaries";
import { AppError } from "@/lib/errors";
import { resendVerificationAction, setLocaleAction, signOutAction } from "@/app/(auth)/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { formMessages } from "@/lib/i18n/messages";
import { NavLink } from "./nav-link";

const LOCALES: Record<Locale, string> = { ar: "العربية", de: "Deutsch", en: "English" };

export const dynamic = "force-dynamic";

const NAV: { href: string; label: DictKey; perm?: Permission }[] = [
  { href: "", label: "nav.overview" },
  { href: "/appointments", label: "nav.appointments", perm: "appointments.read" },
  { href: "/patients", label: "nav.patients", perm: "patients.read" },
  { href: "/doctors", label: "nav.doctors", perm: "doctors.manage" },
  { href: "/services", label: "nav.services", perm: "services.manage" },
  { href: "/branches", label: "nav.branches", perm: "branches.manage" },
  { href: "/staff", label: "nav.staff", perm: "staff.invite" },
  { href: "/website", label: "nav.website", perm: "website.edit" },
  { href: "/domains", label: "nav.domains", perm: "website.publish" },
  { href: "/billing", label: "nav.billing", perm: "billing.manage" },
  { href: "/audit", label: "nav.audit", perm: "audit.read" },
  { href: "/settings", label: "nav.settings", perm: "settings.manage" },
];

export default async function ClinicLayout({ children, params }: { children: React.ReactNode; params: Promise<{ clinic: string }> }) {
  const { clinic: slug } = await params;
  const user = await requireUser();
  let ctx;
  try {
    ctx = await getClinicContext(slug);
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const base = `/app/${slug}`;
  const quietLink = "rounded-md text-muted underline-offset-4 transition-colors hover:text-ink hover:underline";
  return (
    <div className="flex min-h-screen bg-ground font-sans text-ink">
      <aside className="flex w-64 shrink-0 flex-col border-e border-line bg-paper px-4 py-5">
        <Link href="/app" className="flex items-center gap-2.5 rounded-xl px-2 text-lg font-semibold">
          <Logo className="size-9" />
          <span>{t("app.name")}</span>
        </Link>
        <p className="mt-3 truncate rounded-xl bg-ground px-3 py-2 text-sm font-medium" title={ctx.clinic.name}>{ctx.clinic.name}</p>
        <nav aria-label="main" className="mt-4">
          <ul className="grid gap-0.5">
            {NAV.filter((n) => !n.perm || can(ctx, n.perm)).map((n) => (
              <li key={n.href}>
                <NavLink href={`${base}${n.href}`} exact={n.href === ""}>{t(n.label)}</NavLink>
              </li>
            ))}
            {user.isPlatformAdmin && (
              <li><Link href="/admin" className="block rounded-xl px-3 py-2.5 text-primary transition-colors hover:bg-sky/50">{t("nav.admin")}</Link></li>
            )}
          </ul>
        </nav>
        <div className="mt-6 grid gap-3 border-t border-line pt-4 text-sm">
          <p className="truncate"><span className="font-medium">{user.fullName}</span> <span className="text-muted">· {t(`role.${ctx.roleKey}` as DictKey)}</span></p>
          <Link href="/account" className={quietLink}>{t("mfa.account")}{user.mfaEnabledAt ? " ✓" : ""}</Link>
          <form action={setLocaleAction} className="flex flex-wrap gap-1">
            <input type="hidden" name="next" value={base} />
            {(Object.keys(LOCALES) as Locale[]).map((l) => (
              <button key={l} name="locale" value={l} type="submit" lang={l} aria-pressed={l === locale}
                className={`min-h-9 cursor-pointer rounded-lg px-2.5 transition-colors ${l === locale ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink"}`}>
                {LOCALES[l]}
              </button>
            ))}
          </form>
          <form action={signOutAction}><button className={`cursor-pointer ${quietLink}`}>{t("nav.logout")}</button></form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">
        {!user.emailVerifiedAt && (
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-warn px-5 py-3 text-sm text-warn-ink" data-testid="verify-banner">
            <span>{t("auth.verifyBanner")} {t("auth.verifyToPublish")}</span>
            <ActionForm action={resendVerificationAction} messages={formMessages(i18n, "auth.resent")} className="flex items-center gap-2">
              <SubmitButton className={button("quiet", "min-h-9 px-4")}>{t("auth.resend")}</SubmitButton>
            </ActionForm>
          </div>
        )}
        {ctx.clinic.status === "suspended" && <p className="mb-5 rounded-2xl bg-bad px-5 py-3 text-bad-ink">{t("error.FORBIDDEN")}</p>}
        {children}
      </main>
    </div>
  );
}
