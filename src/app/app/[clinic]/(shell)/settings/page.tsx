import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Field, NoPermission, PageHeader } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { getClinicSettings } from "@/modules/clinics/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { settingsAction } from "@/app/app/[clinic]/actions";

export default async function SettingsPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, msgs } = await pageContext(params);
  if (!can(ctx, "settings.manage")) return <NoPermission text={t("state.noPermission")} />;
  const c = await getClinicSettings(ctx);
  return (
    <>
      <PageHeader title={t("nav.settings")} />
      <Card className="max-w-2xl">
        <ActionForm action={settingsAction.bind(null, slug)} messages={msgs}>
          <Field label={t("common.name")} name="name"><input name="name" required defaultValue={c.name} className="input" /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t("common.timezone")} name="timezone"><input name="timezone" required defaultValue={c.timezone} className="input" dir="ltr" /></Field>
            <Field label={t("common.language")} name="defaultLocale">
              <select name="defaultLocale" defaultValue={c.defaultLocale} className="input"><option value="de">Deutsch</option><option value="en">English</option><option value="ar">العربية</option></select>
            </Field>
            <Field label={t("settings.currency")} name="currency"><input name="currency" required pattern="[A-Z]{3}" defaultValue={c.currency} className="input" /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("settings.contactEmail")} name="contactEmail"><input name="contactEmail" type="email" defaultValue={c.contactEmail ?? ""} className="input" /></Field>
            <Field label={t("settings.contactPhone")} name="contactPhone"><input name="contactPhone" defaultValue={c.contactPhone ?? ""} className="input" /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t("settings.lead")} name="bookingLeadMinutes"><input name="bookingLeadMinutes" type="number" min={0} defaultValue={c.bookingLeadMinutes} className="input" /></Field>
            <Field label={t("settings.horizon")} name="bookingHorizonDays"><input name="bookingHorizonDays" type="number" min={1} max={365} defaultValue={c.bookingHorizonDays} className="input" /></Field>
            <Field label={t("settings.interval")} name="slotIntervalMinutes">
              <select name="slotIntervalMinutes" defaultValue={c.slotIntervalMinutes} className="input">{[5, 10, 15, 20, 30, 60].map((n) => <option key={n}>{n}</option>)}</select>
            </Field>
          </div>
          <SubmitButton>{t("common.save")}</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
