import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Field } from "@/components/ui";
import { HoursGrid } from "@/components/hours-grid";
import { OnboardingSteps } from "@/components/onboarding-steps";
import { TEMPLATES } from "@/modules/website/templates";
import { listServices } from "@/modules/services/service";
import { pageContext } from "../_page";
import { onboardingBranchAction, onboardingDoctorAction, onboardingServiceAction, onboardingWebsiteAction } from "../actions";

export default async function OnboardingWizard({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, i18n, msgs, base } = await pageContext(params);
  const step = ctx.clinic.onboardingStep;
  if (ctx.clinic.onboardingCompletedAt || step > 5) redirect(base);
  const services = step === 4 ? await listServices(ctx) : [];
  return (
    <div className="max-w-3xl">
      <h1 className="mb-2 text-2xl font-semibold">{t("onb.title")}</h1>
      <OnboardingSteps current={step} t={t} />
      {step <= 2 && (
        <Card title={t("onb.branch")}>
          <ActionForm action={onboardingBranchAction.bind(null, slug)} messages={msgs}>
            <Field label={t("common.name")} name="name"><input id="name" name="name" required defaultValue={ctx.clinic.name} className="input" /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t("common.address")} name="address"><input id="address" name="address" className="input" /></Field>
              <Field label={t("common.city")} name="city"><input id="city" name="city" className="input" /></Field>
              <Field label={t("common.phone")} name="phone"><input id="phone" name="phone" className="input" /></Field>
            </div>
            <h3 className="font-medium">{t("branches.hours")}</h3>
            <HoursGrid rows={[]} t={t} defaults />
            <SubmitButton>{t("common.next")}</SubmitButton>
          </ActionForm>
        </Card>
      )}
      {step === 3 && (
        <Card title={t("onb.service")}>
          <ActionForm action={onboardingServiceAction.bind(null, slug)} messages={msgs}>
            <Field label={t("common.name")} name="name"><input id="name" name="name" required className="input" /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={t("services.duration")} name="durationMinutes"><input id="durationMinutes" name="durationMinutes" type="number" min={5} max={480} defaultValue={30} className="input" /></Field>
              <Field label={t("services.buffer")} name="bufferMinutes"><input id="bufferMinutes" name="bufferMinutes" type="number" min={0} max={120} defaultValue={0} className="input" /></Field>
              <Field label={`${t("services.price")} (${ctx.clinic.currency})`} name="price"><input id="price" name="price" type="number" min={0} step="0.01" className="input" /></Field>
            </div>
            <SubmitButton>{t("common.next")}</SubmitButton>
          </ActionForm>
        </Card>
      )}
      {step === 4 && (
        <Card title={t("onb.doctor")}>
          <ActionForm action={onboardingDoctorAction.bind(null, slug)} messages={msgs}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("common.name")} name="displayName"><input id="displayName" name="displayName" required className="input" /></Field>
              <Field label={t("doctors.title")} name="title"><input id="title" name="title" placeholder="Dr." className="input" /></Field>
            </div>
            <Field label={t("doctors.specialty")} name="specialty"><input id="specialty" name="specialty" className="input" /></Field>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">{t("doctors.services")}</legend>
              {services.map((s) => (
                <label key={s.id} className="me-4 inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" name="serviceIds[]" value={s.id} defaultChecked /> {s.name}
                </label>
              ))}
            </fieldset>
            <SubmitButton>{t("common.next")}</SubmitButton>
          </ActionForm>
        </Card>
      )}
      {step === 5 && (
        <Card title={t("onb.website")}>
          <ActionForm action={onboardingWebsiteAction.bind(null, slug)} messages={msgs}>
            <div className="grid gap-3 sm:grid-cols-3">
              {TEMPLATES.map((tpl, i) => (
                <label key={tpl.key} className="card flex cursor-pointer items-center gap-2">
                  <input type="radio" name="templateKey" value={tpl.key} defaultChecked={i === 0} />
                  {tpl.name[i18n.locale]}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publishNow" defaultChecked /> {t("web.publish")}</label>
            <SubmitButton>{t("onb.finish")}</SubmitButton>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
