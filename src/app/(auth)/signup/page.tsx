import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { signUpAction } from "../actions";

export default async function SignupPage() {
  const i18n = await getI18n();
  const { t, locale } = i18n;
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">{t("auth.signup")}</h1>
      <ActionForm action={signUpAction} messages={formMessages(i18n)}>
        <input type="hidden" name="locale" value={locale} />
        <Field label={t("auth.fullName")} name="fullName"><input id="fullName" name="fullName" required minLength={2} autoComplete="name" className="input" /></Field>
        <Field label={t("auth.email")} name="email"><input id="email" name="email" type="email" required autoComplete="email" className="input" /></Field>
        <Field label={t("auth.password")} name="password" hint={t("auth.passwordHint")}>
          <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className="input" />
        </Field>
        <SubmitButton className="btn-primary w-full">{t("auth.signup")}</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-sm">{t("auth.haveAccount")} <Link className="btn-link" href="/login">{t("auth.login")}</Link></p>
    </>
  );
}
