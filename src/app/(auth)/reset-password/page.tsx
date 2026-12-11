import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { AuthMessage } from "@/features/auth/message";
import { authTexts } from "@/features/auth/texts";
import { AuthTitle } from "@/features/auth/title";
import { resetPasswordAction } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.reset"))("meta") };
}

/** /reset-password?token=… → resetPasswordAction → /login?reset=1. */
export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const { t, errors, pending, fields } = await authTexts();
  if (!token) {
    return <AuthMessage tone="bad" title={t("verify.badTitle")} text={t("errors.INVALID_TOKEN")} link={{ href: "/forgot-password", label: t("reset.request") }} />;
  }
  return (
    <>
      <AuthTitle title={t("reset.title")} lead={t("reset.lead")} />
      <AuthForm
        action={resetPasswordAction}
        hidden={{ token }}
        fields={[{ ...fields.password(true, t("fields.newPassword")), autoFocus: true }]}
        submit={t("reset.submit")}
        pending={pending}
        errors={errors}
      />
    </>
  );
}
