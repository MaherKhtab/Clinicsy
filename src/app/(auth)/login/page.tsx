import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { signInAction } from "../actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; verified?: string }> }) {
  const sp = await searchParams;
  const i18n = await getI18n();
  const { t } = i18n;
  return (
    <>
      <h1 className="mb-4 text-xl font-semibold">{t("auth.login")}</h1>
      {sp.reset && <p className="alert-success mb-3">{t("auth.resetDone")}</p>}
      {sp.verified && <p className="alert-success mb-3">{t("auth.verified")}</p>}
      <ActionForm action={signInAction} messages={formMessages(i18n)}>
        <input type="hidden" name="next" value={sp.next ?? "/app"} />
        <Field label={t("auth.email")} name="email"><input id="email" name="email" type="email" required autoComplete="email" className="input" /></Field>
        <Field label={t("auth.password")} name="password"><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></Field>
        <SubmitButton className="btn-primary w-full">{t("auth.login")}</SubmitButton>
      </ActionForm>
      <div className="mt-4 flex justify-between text-sm">
        <Link className="btn-link" href="/forgot-password">{t("auth.forgot")}</Link>
        <Link className="btn-link" href="/signup">{t("auth.signup")}</Link>
      </div>
    </>
  );
}
