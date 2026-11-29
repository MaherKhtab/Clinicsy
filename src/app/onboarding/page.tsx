import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { requireUser } from "@/modules/auth/session";
import { TEMPLATES } from "@/modules/website/templates";
import { createClinicAction } from "./actions";
import { OnboardingSteps } from "@/components/onboarding-steps";

const TIMEZONES = ["Europe/Berlin", "Europe/Vienna", "Europe/Zurich", "Europe/London", "Asia/Riyadh", "Asia/Dubai", "Africa/Cairo", "Asia/Amman", "UTC"];

export default async function OnboardingStart() {
  await requireUser();
  const i18n = await getI18n();
  const { t, locale } = i18n;
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">{t("onb.title")}</h1>
      <OnboardingSteps current={1} t={t} />
      <div className="card">
        <h2 className="mb-4 text-lg font-medium">{t("onb.clinic")}</h2>
        <ActionForm action={createClinicAction} messages={formMessages(i18n)}>
          <Field label={t("common.name")} name="name"><input id="name" name="name" required minLength={2} className="input" /></Field>
          <Field label={t("onb.slug")} name="slug" hint="a-z, 0-9, -  →  your-clinic.clinicsy.com">
            <input id="slug" name="slug" required pattern="[a-z0-9][a-z0-9\-]{1,38}[a-z0-9]" className="input" dir="ltr" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t("common.timezone")} name="timezone">
              <select id="timezone" name="timezone" className="input" defaultValue="Europe/Berlin">
                {TIMEZONES.map((tz) => <option key={tz}>{tz}</option>)}
              </select>
            </Field>
            <Field label={t("common.language")} name="defaultLocale">
              <select id="defaultLocale" name="defaultLocale" className="input" defaultValue={locale}>
                <option value="de">Deutsch</option><option value="en">English</option><option value="ar">العربية</option>
              </select>
            </Field>
            <Field label={t("settings.currency")} name="currency">
              <select id="currency" name="currency" className="input" defaultValue="EUR">
                {["EUR", "CHF", "GBP", "USD", "SAR", "AED", "EGP", "JOD"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <Field label={t("web.template")} name="templateKey">
            <select id="templateKey" name="templateKey" className="input">
              {TEMPLATES.map((tpl) => <option key={tpl.key} value={tpl.key}>{tpl.name[locale]}</option>)}
            </select>
          </Field>
          <SubmitButton>{t("common.next")}</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
