import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createBranchAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { BranchFields } from "@/features/clinic-manage/branch-fields";
import { MgHeader, shell } from "@/features/clinic-manage/ui";

/** Add a branch (createBranchAction opens the new branch's page, where its hours are set). */
export default async function NewBranchPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, t, msgs, base }, tm] = await Promise.all([pageContext(params), getTranslations("mg")]);
  if (!can(ctx, "branches.manage")) return <NoPermission text={t("state.noPermission")} />;
  return (
    <div className="@container text-ink" data-testid="mg-branch-new">
      <MgHeader title={tm("br.newTitle")} lead={tm("br.newLead")}>
        <Breadcrumbs label={tm("br.title")} parent={{ href: `${base}/branches`, text: tm("br.title") }} current={tm("br.newTitle")} />
      </MgHeader>
      <ActionForm action={createBranchAction.bind(null, slug)} messages={msgs} className={`${shell} @container mt-6 grid max-w-3xl gap-5`}>
        <BranchFields t={tm} tz={ctx.clinic.timezone} />
        <div className="flex flex-wrap gap-2">
          <SubmitButton className={button("primary", "rounded-full")}>{tm("br.create")}</SubmitButton>
          <Link href={`${base}/branches`} className={button("quiet", "rounded-full")}>{tm("c.cancel")}</Link>
        </div>
      </ActionForm>
    </div>
  );
}
