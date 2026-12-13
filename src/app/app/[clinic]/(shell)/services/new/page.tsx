import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createServiceAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { ServiceFields } from "@/features/clinic-manage/service-fields";
import { MgHeader, shell } from "@/features/clinic-manage/ui";

/** Add a service (createServiceAction opens the new service's page). */
export default async function NewServicePage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, t, msgs, base }, tm] = await Promise.all([pageContext(params), getTranslations("mg")]);
  if (!can(ctx, "services.manage")) return <NoPermission text={t("state.noPermission")} />;
  return (
    <div className="@container text-ink" data-testid="mg-service-new">
      <MgHeader title={tm("sv.newTitle")} lead={tm("sv.newLead")}>
        <Breadcrumbs label={tm("sv.title")} parent={{ href: `${base}/services`, text: tm("sv.title") }} current={tm("sv.newTitle")} />
      </MgHeader>
      <ActionForm action={createServiceAction.bind(null, slug)} messages={msgs} className={`${shell} @container mt-6 grid max-w-3xl gap-5`}>
        <ServiceFields t={tm} currency={ctx.clinic.currency} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton className={button("primary", "rounded-full")}>{tm("sv.create")}</SubmitButton>
          <Link href={`${base}/services`} className={button("quiet", "rounded-full")}>{tm("c.cancel")}</Link>
        </div>
      </ActionForm>
    </div>
  );
}
