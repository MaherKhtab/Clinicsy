import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { sessionToken } from "@/modules/auth/session";
import { resolvePendingSession } from "@/modules/auth/mfa";
import { completeMfaLoginAction } from "@/app/account/actions";

export const dynamic = "force-dynamic";

export default async function MfaLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const token = await sessionToken();
  if (!token || !(await resolvePendingSession(token))) redirect("/login");
  const { next } = await searchParams;
  const i18n = await getI18n();
  const { t } = i18n;
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">{t("mfa.loginTitle")}</h1>
      <ActionForm action={completeMfaLoginAction} messages={formMessages(i18n)}>
        <input type="hidden" name="next" value={next ?? "/app"} />
        <Field label={t("mfa.codeOrRecovery")} name="code">
          <input id="code" name="code" required maxLength={20} autoFocus autoComplete="one-time-code" inputMode="numeric" className="input" dir="ltr" />
        </Field>
        <SubmitButton className="btn-primary w-full">{t("mfa.verify")}</SubmitButton>
      </ActionForm>
    </>
  );
}
