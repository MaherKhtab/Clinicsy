import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { getClinicContext, requireUser } from "@/modules/auth/session";
import type { DictKey, Locale } from "@/lib/i18n/dictionaries";
import { AppError } from "@/lib/errors";
import { resendVerificationAction, setLocaleAction, signOutAction } from "@/app/(auth)/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { formMessages } from "@/lib/i18n/messages";
import { subLinks, visibleItems, type SidebarId } from "./nav";
import { SidebarFrame } from "./sidebar-frame";

const LOCALES: Record<Locale, string> = { ar: "العربية", de: "Deutsch", en: "English" };

export const dynamic = "force-dynamic";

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
  const items = visibleItems(ctx.permissions);
  const labels: Partial<Record<SidebarId, string>> = Object.fromEntries(items.map((i) => [i.id, t(`side.${i.id}` as DictKey)]));
  const subs = Object.fromEntries(items.map((i) => [i.id, subLinks(i.id, ctx.permissions).map((s) => ({ path: s.path, label: t(`nav.${s.key}`) }))]));
  return (
    <SidebarFrame
      base={base}
      items={items}
      labels={labels}
      subs={subs}
      menuLabel={t("side.menu")}
      top={
        <div className="flex min-w-0 items-center gap-3 lg:block">
          <Link href="/app" className="flex shrink-0 items-center gap-2.5 rounded-xl px-2 text-lg font-semibold">
            <Logo className="size-9" />
            <span className="max-lg:sr-only">{t("app.name")}</span>
          </Link>
          <p className="min-w-0 truncate rounded-xl bg-ground px-3 py-2 text-sm font-medium lg:mt-3" title={ctx.clinic.name}>{ctx.clinic.name}</p>
        </div>
      }
      extra={user.isPlatformAdmin && (
        <li><Link href="/admin" className="mt-2 block rounded-xl px-3 py-2.5 text-primary transition-colors hover:bg-sky/50">{t("nav.admin")}</Link></li>
      )}
      bottom={
        <div className="grid gap-3 border-t border-line pt-4 text-sm">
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
      }
    >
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
    </SidebarFrame>
  );
}
