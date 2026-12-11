import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthForm } from "@/features/auth/auth-form";
import { authTexts } from "@/features/auth/texts";
import { AuthTitle, textLink } from "@/features/auth/title";
import { signUpAction } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.signup"))("meta") };
}

/** /signup → signUpAction → /onboarding. */
export default async function SignupPage() {
  const [{ t, errors, pending, fields }, locale] = await Promise.all([authTexts(), getLocale()]);
  return (
    <>
      <AuthTitle title={t("signup.title")} lead={t("signup.lead")} />
      <AuthForm
        action={signUpAction}
        hidden={{ locale }}
        fields={[{ ...fields.fullName(), autoFocus: true }, fields.email(), fields.password(true)]}
        submit={t("signup.submit")}
        pending={pending}
        errors={errors}
        footer={
          <p className="text-sm leading-relaxed text-muted">
            {t.rich("signup.terms", {
              terms: (c) => <Link href="/legal#terms" className={textLink}>{c}</Link>,
              privacy: (c) => <Link href="/legal#privacy" className={textLink}>{c}</Link>,
            })}
          </p>
        }
      />
      <p className="mt-8 border-t border-line pt-6 text-muted">
        {t("signup.haveAccount")} <Link href="/login" className={textLink}>{t("signup.signIn")}</Link>
      </p>
    </>
  );
}
