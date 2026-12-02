import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { MfaSetup } from "@/components/mfa-setup";
import { Badge, Card, Field, PageHeader } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { requireUser } from "@/modules/auth/session";
import { getMfaStatus } from "@/modules/auth/mfa";
import { confirmMfaAction, disableMfaAction, startMfaAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireUser();
  const i18n = await getI18n();
  const { t } = i18n;
  const mfa = await getMfaStatus(user.id);
  return (
    <main className="mx-auto max-w-2xl p-6">
      <PageHeader title={t("mfa.account")} subtitle={`${user.fullName} · ${user.email}`} actions={<Link className="btn-secondary" href="/app">{t("common.back")}</Link>} />
      <Card title={t("mfa.title")}>
        <div className="mb-3 flex items-center gap-2">
          <Badge tone={mfa.enabled ? "green" : "amber"}>{t(mfa.enabled ? "mfa.status.on" : "mfa.status.off")}</Badge>
          {mfa.enabled && <span className="text-sm text-slate-600">{t("mfa.left", { n: mfa.recoveryCodesLeft })}</span>}
        </div>
        <p className="mb-4 text-sm text-slate-600">{t("mfa.intro")}</p>
        {mfa.enabled ? (
          <ActionForm action={disableMfaAction} messages={formMessages(i18n, "common.saved")}>
            <Field label={t("mfa.codeOrRecovery")} name="code"><input name="code" required maxLength={20} autoComplete="one-time-code" className="input max-w-xs" dir="ltr" /></Field>
            <SubmitButton className="btn-danger">{t("mfa.disable")}</SubmitButton>
          </ActionForm>
        ) : (
          <MfaSetup
            startAction={startMfaAction}
            confirmAction={confirmMfaAction}
            labels={{
              start: t("mfa.start"), secret: t("mfa.secret"), openApp: t("mfa.openApp"), code: t("mfa.code"), confirm: t("mfa.confirm"),
              recoveryTitle: t("mfa.recoveryTitle"), recoveryHint: t("mfa.recoveryHint"), error: t("error.invalid_code"),
            }}
          />
        )}
      </Card>
    </main>
  );
}
