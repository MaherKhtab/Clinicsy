import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { OnboardingFrame } from "@/features/onboarding/frame";
import { ClinicIdentity } from "@/features/onboarding/clinic-identity";
import { wizardTexts } from "@/features/onboarding/texts";
import { SelectField, WizardForm } from "@/features/onboarding/wizard-form";
import { localeNames, locales } from "@/i18n/config";
import { env } from "@/lib/env";
import { requireUser } from "@/modules/auth/session";
import { createClinicAction } from "./actions";

export const dynamic = "force-dynamic";

const TIMEZONES = ["Europe/Berlin", "Europe/Vienna", "Europe/Zurich", "Europe/London", "Asia/Riyadh", "Asia/Dubai", "Africa/Cairo", "Asia/Amman", "UTC"];
const CURRENCIES = ["EUR", "CHF", "GBP", "USD", "SAR", "AED", "EGP", "JOD"];

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("onboarding"))("meta") };
}

/**
 * Step 1 of the setup wizard: creates the clinic (createClinicAction → createClinic, unchanged),
 * which redirects to /app/[clinic]/onboarding for steps 2 to 5. The website template is chosen in step 5.
 */
export default async function OnboardingStart() {
  await requireUser();
  const [{ t, errors, submit, pending }, locale] = await Promise.all([wizardTexts(), getLocale()]);
  return (
    <OnboardingFrame step={1} locale={locale} title={t("clinic.title")} lead={t("clinic.lead")}>
      <WizardForm action={createClinicAction} errors={errors} submit={submit} pending={pending}>
        <div className="grid gap-6">
          <ClinicIdentity labels={{ name: t("clinic.name"), slug: t("clinic.slug"), hint: t.raw("clinic.slugHint") as string }} domain={env().ROOT_DOMAIN} />
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          <SelectField name="defaultLocale" label={t("clinic.language")} defaultValue={locale} options={locales.map((l) => [l, localeNames[l]])} />
          <SelectField name="timezone" label={t("clinic.timezone")} defaultValue="Europe/Berlin" options={TIMEZONES.map((z) => [z, z.replace("_", " ")])} />
          <SelectField name="currency" label={t("clinic.currency")} defaultValue="EUR" options={CURRENCIES.map((c) => [c, c])} />
        </div>
      </WizardForm>
    </OnboardingFrame>
  );
}
