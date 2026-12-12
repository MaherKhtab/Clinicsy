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
  const initials = user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const items = visibleItems(ctx.permissions);
  const labels: Partial<Record<SidebarId, string>> = Object.fromEntries(items.map((i) => [i.id, t(`side.${i.id}` as DictKey)]));
  const subs = Object.fromEntries(items.map((i) => [i.id, subLinks(i.id, ctx.permissions).map((s) => ({ ...s, label: t(s.label as DictKey) }))]));
  return (
    <SidebarFrame
      base={base}
      items={items}
      labels={labels}
      subs={subs}
      menuLabel={t("side.menu")}
      top={
        <div className="flex min-w-0 items-center gap-3 lg:block">
          <Link href="/app" className="flex shrink-0 items-center gap-2.5 rounded-xl px-2 text-[17px] font-semibold">
            <Logo className="size-8" />
            <span className="max-lg:sr-only">{t("app.name")}</span>
          </Link>
          <p className="min-w-0 truncate rounded-lg border border-line/60 bg-paper px-3 py-2 text-[13.5px] font-normal lg:mt-4" title={ctx.clinic.name}>{ctx.clinic.name}</p>
        </div>
      }
      extra={user.isPlatformAdmin ? { href: "/admin", label: t("nav.admin") } : undefined}
      railTop={
        <Link href="/app" title={ctx.clinic.name} className="grid size-11 place-items-center rounded-xl transition-transform duration-150 ease-out active:scale-[0.96]">
          <Logo className="size-8" /><span className="sr-only">{t("app.name")} · {ctx.clinic.name}</span>
        </Link>
      }
      railBottom={
        <Link href="/account" title={`${user.fullName} · ${user.email}`} className="grid size-11 place-items-center rounded-full transition-transform duration-150 ease-out active:scale-[0.96]">
          <span aria-hidden className="grid size-9 place-items-center rounded-full bg-good text-[13px] font-medium text-good-ink">{initials}</span>
          <span className="sr-only">{t("mfa.account")}</span>
        </Link>
      }
      bottom={
        <div className="grid gap-3 border-t border-line/60 px-1 pt-4">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-good text-[13px] font-medium text-good-ink">{initials}</span>
            <span className="min-w-0">
              <bdi className="block truncate text-[14px] font-medium">{user.fullName}</bdi>
              <span className="block truncate text-[12.5px] text-muted">{t(`role.${ctx.roleKey}` as DictKey)} · <bdi dir="ltr">{user.email}</bdi></span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px]">
            <Link href="/account" className={quietLink}>{t("mfa.account")}{user.mfaEnabledAt ? " ✓" : ""}</Link>
            <form action={signOutAction}><button className={`cursor-pointer ${quietLink}`}>{t("nav.logout")}</button></form>
          </div>
          <form action={setLocaleAction} className="flex gap-1 rounded-lg bg-paper p-1">
            <input type="hidden" name="next" value={base} />
            {(Object.keys(LOCALES) as Locale[]).map((l) => (
              <button key={l} name="locale" value={l} type="submit" lang={l} aria-pressed={l === locale}
                className={`min-h-8 flex-1 cursor-pointer rounded-md px-2 text-[13px] transition-[background-color,color] duration-150 ${l === locale ? "bg-sky font-medium text-ink" : "text-muted hover:text-ink"}`}>
                {LOCALES[l]}
              </button>
            ))}
          </form>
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
