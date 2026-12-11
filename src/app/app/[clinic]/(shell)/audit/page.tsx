import { Card, EmptyState, NoPermission, PageHeader } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { listAudit } from "@/modules/audit/service";
import { withTenant } from "@/lib/db/tenant";
import { formatLocal } from "@/lib/time";
import { pageContext } from "@/app/app/[clinic]/_page";

export default async function AuditPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { ctx, t, i18n } = await pageContext(params);
  if (!can(ctx, "audit.read")) return <NoPermission text={t("state.noPermission")} />;
  const rows = await withTenant(ctx, (tx) => listAudit(tx, ctx.clinicId, 200));
  return (
    <>
      <PageHeader title={t("nav.audit")} />
      <Card>
        {rows.length === 0 ? <EmptyState text={t("state.empty")} /> : (
          <table className="table">
            <thead><tr><th>{t("audit.when")}</th><th>{t("audit.actor")}</th><th>{t("audit.action")}</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{formatLocal(r.createdAt, ctx.clinic.timezone, i18n.intl)}</td>
                  <td>{r.actorName ?? t("audit.system")}</td>
                  <td><code>{r.action}</code></td>
                  <td className="text-xs text-slate-500">{r.entityType ? `${r.entityType}:${r.entityId?.slice(0, 8)}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
