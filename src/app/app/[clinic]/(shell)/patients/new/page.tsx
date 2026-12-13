import { getTranslations } from "next-intl/server";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { localDate } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createPatientAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { PtHeader } from "@/features/clinic-patients/header";
import { PatientForm } from "@/features/clinic-patients/patient-form";

/** Add a patient in the workspace layout (field cards and a live summary), saved through createPatientAction. */
export default async function NewPatientPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, msgs, base, i18n }, tp] = await Promise.all([pageContext(params), getTranslations("pt")]);
  const labels = { list: tp("list"), files: tp("files"), visits: tp("visits"), new: tp("add") };
  const read = can(ctx, "patients.read");
  const header = (
    <PtHeader title={tp("add")} lead={tp("lead")} base={base} current="new" canAdd={false} labels={read ? labels : { ...labels, files: "", visits: "", list: "" }}>
      {read && <Breadcrumbs label={tp("list")} parent={{ href: `${base}/patients`, text: tp("title") }} current={tp("add")} />}
    </PtHeader>
  );
  if (!can(ctx, "patients.manage")) return <div className="@container text-ink">{header}<p className="mt-6 rounded-[20px] bg-paper p-6">{tp("denied")}</p></div>;
  const locale = (["ar", "de", "en"] as const).find((l) => l === i18n.locale) ?? "de";
  return (
    <div className="@container text-ink" data-testid="pt-new">
      {header}
      <PatientForm
        layout="page" action={createPatientAction.bind(null, slug)} msgs={msgs} today={localDate(new Date(), ctx.clinic.timezone)} cancelHref={`${base}/patients`}
        initial={{ fullName: "", phone: "", email: "", dateOfBirth: "", preferredLocale: locale, consentMarketing: false, adminNote: "" }}
      />
    </div>
  );
}
