import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { DurationField } from "@/features/onboarding/duration-field";
import { OnboardingFrame } from "@/features/onboarding/frame";
import { HoursEditor } from "@/features/onboarding/hours-editor";
import { TemplateChoice } from "@/features/onboarding/template-choice";
import { wizardTexts } from "@/features/onboarding/texts";
import { Group, TextField, WizardForm } from "@/features/onboarding/wizard-form";
import type { Locale } from "@/i18n/config";
import { AppError } from "@/lib/errors";
import { getClinicContext } from "@/modules/auth/session";
import { listServices } from "@/modules/services/service";
import { onboardingBranchAction, onboardingDoctorAction, onboardingServiceAction, onboardingWebsiteAction } from "../actions";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("onboarding"))("meta") };
}

const STEP_KEYS = { 2: "location", 3: "service", 4: "doctor", 5: "website" } as const;

/**
 * Steps 2 to 5 of the setup wizard, outside the clinic's sidebar layout (that lives in ../(shell)).
 * The step comes from the clinic (onboardingStep); each action saves, advances it and redirects back here,
 * the last one to the dashboard. The actions in ../actions.ts are unchanged.
 */
export default async function OnboardingWizard({ params }: { params: Promise<{ clinic: string }> }) {
  const { clinic: slug } = await params;
  let ctx;
  try {
    ctx = await getClinicContext(slug);
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const clinic = ctx.clinic;
  if (clinic.onboardingCompletedAt || clinic.onboardingStep > 5) redirect(`/app/${slug}`);
  const step = Math.max(2, clinic.onboardingStep) as 2 | 3 | 4 | 5;
  const key = STEP_KEYS[step];
  const [{ t, errors, submit, pending }, locale] = await Promise.all([wizardTexts(), getLocale() as Promise<Locale>]);
  const services = step === 4 ? await listServices(ctx) : [];
  const weekdays = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 7 + d)))]));
  const optional = t("optional");

  return (
    <OnboardingFrame step={step} locale={locale} title={t(`${key}.title`)} lead={t(`${key}.lead`)}>
      {step === 2 && (
        <WizardForm action={onboardingBranchAction.bind(null, slug)} errors={errors} submit={submit} pending={pending}>
          <Group>
            <TextField name="name" label={t("location.name")} defaultValue={clinic.name} maxLength={120} />
            <div className="grid gap-6 sm:grid-cols-[2fr_1fr]">
              <TextField name="address" label={t("location.address")} optional={optional} autoComplete="street-address" maxLength={200} />
              <TextField name="city" label={t("location.city")} optional={optional} autoComplete="address-level2" maxLength={80} />
            </div>
            <TextField name="phone" label={t("location.phone")} optional={optional} type="tel" autoComplete="tel" ltr maxLength={40} className="sm:max-w-xs" />
          </Group>
          <HoursEditor
            days={weekdays}
            labels={{ hours: t("location.hours"), closed: t("location.closed"), from: t("location.from"), to: t("location.to"), break: t("location.break"), addBreak: t("location.addBreak"), removeBreak: t("location.removeBreak"), open: t.raw("location.open") as string, copy: t("location.copy") }}
          />
        </WizardForm>
      )}

      {step === 3 && (
        <WizardForm action={onboardingServiceAction.bind(null, slug)} errors={errors} submit={submit} pending={pending}>
          <Group>
            <TextField name="name" label={t("service.name")} autoFocus maxLength={120} />
            <DurationField label={t("service.duration")} preset={t.raw("service.preset") as string} />
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField name="bufferMinutes" label={t("service.buffer")} hint={t("service.bufferHint")} type="number" inputMode="numeric" min={0} max={120} step={5} defaultValue={0} ltr />
              <TextField name="price" label={t("service.price", { currency: clinic.currency })} hint={t("service.priceHint")} optional={optional} type="number" inputMode="decimal" min={0} step="0.01" ltr suffix={clinic.currency} />
            </div>
          </Group>
        </WizardForm>
      )}

      {step === 4 && (
        <WizardForm action={onboardingDoctorAction.bind(null, slug)} errors={errors} submit={submit} pending={pending}>
          <Group>
            <div className="grid gap-6 sm:grid-cols-[8rem_1fr]">
              <TextField name="title" label={t("doctor.honorific")} optional={optional} placeholder={t("doctor.honorificPlaceholder")} maxLength={60} />
              <TextField name="displayName" label={t("doctor.name")} autoFocus maxLength={120} />
            </div>
            <TextField name="specialty" label={t("doctor.specialty")} optional={optional} maxLength={120} />
          </Group>
          {services.length > 0 && (
            <fieldset>
              <legend className="mb-3 font-medium">{t("doctor.services")}</legend>
              <div className="flex flex-wrap gap-2">
                {services.map((s) => (
                  <label key={s.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-line bg-paper px-4 transition-colors hover:border-field has-[:checked]:border-primary has-[:checked]:bg-sky/40">
                    <input type="checkbox" name="serviceIds[]" value={s.id} defaultChecked className="size-4 accent-[var(--primary)]" />
                    {s.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </WizardForm>
      )}

      {step === 5 && (
        <WizardForm action={onboardingWebsiteAction.bind(null, slug)} errors={errors} submit={t("finish")} pending={pending}>
          <TemplateChoice locale={locale} legend={t("website.template")} />
          <div className="grid gap-3">
            <label className="flex cursor-pointer items-start gap-4 rounded-2xl border border-line bg-paper p-4">
              <input type="checkbox" name="publishNow" defaultChecked disabled={!ctx.emailVerified} className="switch mt-0.5" aria-describedby="publish-hint" />
              <span>
                <span className="block font-medium">{t("website.publish")}</span>
                <span id="publish-hint" className="block text-sm text-muted">{ctx.emailVerified ? t("website.publishHint") : t("website.verify")}</span>
              </span>
            </label>
          </div>
        </WizardForm>
      )}
    </OnboardingFrame>
  );
}
