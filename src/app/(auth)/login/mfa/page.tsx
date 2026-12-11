import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { completeMfaLoginAction } from "@/app/account/actions";
import { AuthForm } from "@/features/auth/auth-form";
import { authTexts } from "@/features/auth/texts";
import { AuthTitle, textLink } from "@/features/auth/title";
import { resolvePendingSession } from "@/modules/auth/mfa";
import { sessionToken } from "@/modules/auth/session";
import { signOutAction } from "../../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.mfa"))("meta") };
}

export default async function MfaLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const token = await sessionToken();
  if (!token || !(await resolvePendingSession(token))) redirect("/login");
  const { next } = await searchParams;
  const { t, errors, pending } = await authTexts();
  return (
    <>
      <AuthTitle title={t("mfa.title")} lead={t("mfa.lead")} />
      <AuthForm
        action={completeMfaLoginAction}
        hidden={{ next: next ?? "/app" }}
        fields={[{ name: "code", label: t("fields.code"), hint: t("fields.codeHint"), auto: "one-time-code", maxLength: 20, numeric: true, autoFocus: true, error: t("errors.field.code") }]}
        submit={t("mfa.submit")}
        pending={pending}
        errors={errors}
      />
      <form action={signOutAction} className="mt-8 border-t border-line pt-6">
        <button type="submit" className={`${textLink} min-h-11 cursor-pointer`}>{t("mfa.back")}</button>
      </form>
    </>
  );
}
