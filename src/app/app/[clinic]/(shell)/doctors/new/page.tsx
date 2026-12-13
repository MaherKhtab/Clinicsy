import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createDoctorAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { listServices } from "@/modules/services/service";
import { DoctorFields } from "@/features/clinic-manage/doctor-fields";
import { MgHeader, shell } from "@/features/clinic-manage/ui";

/** Add a doctor (createDoctorAction opens the new doctor's file, where the hours are set). */
export default async function NewDoctorPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, t, msgs, base }, tm] = await Promise.all([pageContext(params), getTranslations("mg")]);
  if (!can(ctx, "doctors.manage")) return <NoPermission text={t("state.noPermission")} />;
  const services = (await listServices(ctx)).filter((s) => s.isActive).map((s) => ({ id: s.id, name: s.name }));
  return (
    <div className="@container text-ink" data-testid="mg-doctor-new">
      <MgHeader title={tm("team.doctor.newTitle")} lead={tm("team.doctor.newLead")}>
        <Breadcrumbs label={tm("team.doctors.title")} parent={{ href: `${base}/doctors`, text: tm("team.doctors.title") }} current={tm("team.doctor.newTitle")} />
      </MgHeader>
      <ActionForm action={createDoctorAction.bind(null, slug)} messages={msgs} className={`${shell} mt-6 grid max-w-3xl gap-5`}>
        <DoctorFields t={tm} services={services} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton className={button("primary", "rounded-full")}>{tm("team.doctor.create")}</SubmitButton>
          <Link href={`${base}/doctors`} className={button("quiet", "rounded-full")}>{tm("c.cancel")}</Link>
        </div>
      </ActionForm>
    </div>
  );
}
