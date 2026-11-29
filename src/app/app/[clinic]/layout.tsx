import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { getClinicContext, requireUser } from "@/modules/auth/session";
import type { Permission } from "@/modules/rbac/permissions";
import { can } from "@/modules/rbac/policy";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { AppError } from "@/lib/errors";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { resendVerificationAction, signOutAction } from "@/app/(auth)/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { formMessages } from "@/lib/i18n/messages";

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
  return (
    <div className="flex min-h-screen">
      <aside className="w-60 shrink-0 border-e border-slate-200 bg-white p-4">
        <Link href="/app" className="mb-1 block text-lg font-bold text-teal-800">{t("app.name")}</Link>
        <p className="mb-4 truncate text-sm text-slate-600" title={ctx.clinic.name}>{ctx.clinic.name}</p>
        <nav aria-label="main">
          <ul className="space-y-1">
            {NAV.filter((n) => !n.perm || can(ctx, n.perm)).map((n) => (
              <li key={n.href}>
                <Link href={`${base}${n.href}`} className="block rounded px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">{t(n.label)}</Link>
              </li>
            ))}
            {user.isPlatformAdmin && (
              <li><Link href="/admin" className="block rounded px-3 py-2 text-sm text-violet-700 hover:bg-violet-50">{t("nav.admin")}</Link></li>
            )}
          </ul>
        </nav>
        <div className="mt-6 space-y-3 border-t border-slate-200 pt-4 text-sm">
          <p className="truncate text-slate-600">{user.fullName} · {t(`role.${ctx.roleKey}` as DictKey)}</p>
          <Link href="/account" className="btn-link block">{t("mfa.account")}{user.mfaEnabledAt ? " ✓" : ""}</Link>
          <LocaleSwitcher current={locale} next={base} />
          <form action={signOutAction}><button className="btn-link">{t("nav.logout")}</button></form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6">
        {!user.emailVerifiedAt && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="verify-banner">
            <span>{t("auth.verifyBanner")} {t("auth.verifyToPublish")}</span>
            <ActionForm action={resendVerificationAction} messages={formMessages(i18n, "auth.resent")} className="flex items-center gap-2">
              <SubmitButton className="btn-secondary">{t("auth.resend")}</SubmitButton>
            </ActionForm>
          </div>
        )}
        {ctx.clinic.status === "suspended" && <p className="alert-error mb-4">{t("error.FORBIDDEN")}</p>}
        {children}
      </main>
    </div>
  );
}
