import { ActionForm, SubmitButton } from "@/components/action-form";
import { ErrorState, Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { resetPasswordAction } from "../actions";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const i18n = await getI18n();
  const { t } = i18n;
  if (!token) return <ErrorState text={t("error.INVALID_TOKEN")} />;
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">{t("auth.newPassword")}</h1>
      <ActionForm action={resetPasswordAction} messages={formMessages(i18n)}>
        <input type="hidden" name="token" value={token} />
        <Field label={t("auth.newPassword")} name="password" hint={t("auth.passwordHint")}>
          <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className="input" />
        </Field>
        <SubmitButton className="btn-primary w-full">{t("common.save")}</SubmitButton>
      </ActionForm>
    </>
  );
}
