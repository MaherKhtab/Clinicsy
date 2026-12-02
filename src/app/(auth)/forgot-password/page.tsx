import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { forgotPasswordAction } from "../actions";

export default async function ForgotPage() {
  const i18n = await getI18n();
  const { t } = i18n;
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">{t("auth.forgot")}</h1>
      <ActionForm action={forgotPasswordAction} messages={formMessages(i18n, "auth.resetSent")}>
        <Field label={t("auth.email")} name="email"><input id="email" name="email" type="email" required className="input" /></Field>
        <SubmitButton className="btn-primary w-full">{t("auth.resetRequest")}</SubmitButton>
      </ActionForm>
    </>
  );
}
