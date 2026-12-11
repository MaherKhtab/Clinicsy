import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { authTexts } from "@/features/auth/texts";
import { AuthTitle, textLink } from "@/features/auth/title";
import { forgotPasswordAction } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.forgot"))("meta") };
}

export default async function ForgotPage() {
  const { t, errors, pending, fields } = await authTexts();
  return (
    <>
      <AuthTitle title={t("forgot.title")} lead={t("forgot.lead")} />
      <AuthForm
        action={forgotPasswordAction}
        fields={[{ ...fields.email(), autoFocus: true }]}
        submit={t("forgot.submit")}
        pending={pending}
        errors={errors}
        done={{ title: t("forgot.sentTitle"), text: t("forgot.sent"), link: { href: "/login", label: t("forgot.back") } }}
      />
      <p className="mt-8 border-t border-line pt-6">
        <Link href="/login" className={textLink}>{t("forgot.back")}</Link>
      </p>
    </>
  );
}
