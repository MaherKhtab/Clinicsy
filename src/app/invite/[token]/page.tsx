import { ActionForm, SubmitButton } from "@/components/action-form";
import { ErrorState, Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { getInvitation } from "@/modules/memberships/service";
import { getCurrentUser } from "@/modules/auth/session";
import { acceptInvitationAction } from "@/app/(auth)/actions";
import type { DictKey } from "@/lib/i18n/dictionaries";

export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const i18n = await getI18n();
  const { t } = i18n;
  const inv = /^[A-Za-z0-9_-]{20,100}$/.test(token) ? await getInvitation(token) : null;
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-md">
        {!inv ? <ErrorState text={t("error.INVALID_TOKEN")} /> : (
          <>
            <h1 className="mb-2 text-xl font-semibold">{inv.clinicName}</h1>
            <p className="mb-4 text-sm text-slate-600">{t("staff.role")}: {t(`role.${inv.roleKey}` as DictKey)} · {inv.email}</p>
            <ActionForm action={acceptInvitationAction.bind(null, token)} messages={formMessages(i18n)}>
              {!user && (
                <>
                  <Field label={t("auth.fullName")} name="fullName"><input id="fullName" name="fullName" required className="input" /></Field>
                  <Field label={t("auth.password")} name="password" hint={t("auth.passwordHint")}>
                    <input id="password" name="password" type="password" required minLength={10} className="input" />
                  </Field>
                </>
              )}
              <SubmitButton className="btn-primary w-full">{t("appt.confirm")}</SubmitButton>
            </ActionForm>
          </>
        )}
      </div>
    </div>
  );
}
