import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { authTexts } from "@/features/auth/texts";
import { AuthTitle, notice, textLink } from "@/features/auth/title";
import { signInAction } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.login"))("meta") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; verified?: string }> }) {
  const sp = await searchParams;
  const { t, errors, pending, fields } = await authTexts();
  return (
    <>
      <AuthTitle title={t("login.title")} lead={t("login.lead")} />
      {sp.reset && <p role="status" className={notice}>{t("login.resetDone")}</p>}
      {sp.verified && <p role="status" className={notice}>{t("login.verified")}</p>}
      <AuthForm
        action={signInAction}
        hidden={{ next: sp.next ?? "/app" }}
        fields={[{ ...fields.email(), autoFocus: true }, fields.password(false)]}
        submit={t("login.submit")}
        pending={pending}
        errors={errors}
        footer={<Link href="/forgot-password" className={`${textLink} justify-self-start`}>{t("login.forgot")}</Link>}
      />
      <p className="mt-8 border-t border-line pt-6 text-muted">
        {t("login.noAccount")} <Link href="/signup" className={textLink}>{t("login.create")}</Link>
      </p>
    </>
  );
}
