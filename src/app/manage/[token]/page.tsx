import { ActionForm, SubmitButton } from "@/components/action-form";
import { BookingFields } from "@/components/booking-fields";
import { ErrorState } from "@/components/ui";
import { getManagedAppointment } from "@/modules/appointments/service";
import { INTL_LOCALE, translate, type Locale } from "@/lib/i18n/dictionaries";
import { formMessages } from "@/lib/i18n/messages";
import { getI18n } from "@/lib/i18n/server";
import { formatLocal, localDate } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { patientCancelAction, patientRescheduleAction } from "./actions";

export const dynamic = "force-dynamic";

/** Patient self-service page reached via the secret, expiring link from the e-mail. */
export default async function ManagePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let a;
  try {
    a = await getManagedAppointment(token);
  } catch {
    const { t } = await getI18n();
    return <main className="mx-auto max-w-lg p-6"><ErrorState text={t("error.INVALID_TOKEN")} /></main>;
  }
  const locale = a.patientLocale as Locale;
  const i18n = await getI18n(locale);
  const t = (k: DictKey) => translate(locale, k);
  const active = a.status === "pending" || a.status === "confirmed";
  const future = a.startsAt.getTime() > Date.now();
  return (
    <main lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="mx-auto max-w-2xl space-y-4 p-6">
      <div className="card">
        <h1 className="text-xl font-semibold">{a.clinicName}</h1>
        <p className="mt-2">{a.serviceName} · {a.doctorName}</p>
        <p className="font-medium" data-testid="manage-when">{formatLocal(a.startsAt, a.branchTz, INTL_LOCALE[locale], { dateStyle: "full", timeStyle: "short" })}</p>
        <p className="text-sm text-slate-600">{a.branchName}{a.branchAddress ? ` · ${a.branchAddress}` : ""}</p>
        <p className="mt-2 text-sm" data-testid="manage-status">{t(`status.${a.status}` as DictKey)}</p>
      </div>
      {!active && a.status === "cancelled" && <p className="alert-success" role="status">{t("public.cancelled")}</p>}
      {active && future && (
        <>
          <div className="card">
            <h2 className="mb-3 font-medium">{t("appt.reschedule")}</h2>
            <ActionForm action={patientRescheduleAction.bind(null, token)} messages={formMessages(i18n, "common.saved")}>
              <BookingFields
                endpoint={`/api/public/${a.clinicSlug}/slots`} branches={[]} services={[]} doctors={[]}
                fixed={{ branchId: a.branchId, serviceId: a.serviceId, doctorId: a.doctorId, exclude: "" }}
                timezone={a.branchTz} intlLocale={INTL_LOCALE[locale]} initialDate={localDate(a.startsAt, a.branchTz)}
                labels={{ branch: "", service: "", doctor: "", anyDoctor: "", date: t("common.date"), slots: t("appt.slots"), loading: t("common.loading"), empty: t("appt.noSlots"), error: t("state.error") }}
              />
              <SubmitButton>{t("appt.reschedule")}</SubmitButton>
            </ActionForm>
          </div>
          <div className="card">
            <ActionForm action={patientCancelAction.bind(null, token)} messages={formMessages(i18n, "public.cancelled")} confirm={t("appt.cancel")}>
              <SubmitButton className="btn-danger">{t("appt.cancel")}</SubmitButton>
            </ActionForm>
          </div>
        </>
      )}
    </main>
  );
}
