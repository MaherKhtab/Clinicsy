import { NoPermission } from "@/components/ui";
import { SiteClosed } from "@/components/site-closed";
import { can } from "@/modules/rbac/policy";
import { pageContext } from "@/app/app/[clinic]/_page";

/** Owner-only preview of the page visitors will see while the website is locked (UI only, not shown on /site yet). */
export default async function LockedPreviewPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { ctx, t } = await pageContext(params);
  if (!can(ctx, "website.edit")) return <NoPermission text={t("state.noPermission")} />;
  return (
    <>
      <p className="mb-4 rounded-xl bg-warn px-4 py-2 text-sm text-warn-ink">{t("lock.preparing")}</p>
      <SiteClosed clinicName={ctx.clinic.name}
        texts={{ title: t("lock.closedTitle"), soon: t("lock.closedSoon"), owner: t("lock.owner"), password: t("lock.password"), enter: t("lock.enter") }} />
    </>
  );
}
