import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, Field, NoPermission, PageHeader } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { listDomains, subdomainUrl, VERIFY_PREFIX } from "@/modules/domains/service";
import { env } from "@/lib/env";
import { pageContext } from "@/app/app/[clinic]/_page";
import { addDomainAction, removeDomainAction, verifyDomainAction } from "@/app/app/[clinic]/actions";

export default async function DomainsPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, msgs } = await pageContext(params);
  if (!can(ctx, "website.publish")) return <NoPermission text={t("state.noPermission")} />;
  const domains = await listDomains(ctx);
  const target = `${ctx.clinic.slug}.${env().ROOT_DOMAIN}`;
  const domainMsgs = { ...msgs, errors: { ...msgs.errors, "CONFLICT:dns_record_not_found": t("domains.dnsMissing") } };
  return (
    <>
      <PageHeader title={t("nav.domains")} />
      <Card title={t("domains.subdomain")} className="mb-4">
        <a className="btn-link" href={subdomainUrl(ctx.clinic.slug)} target="_blank" rel="noreferrer" dir="ltr">{subdomainUrl(ctx.clinic.slug)}</a>
      </Card>
      <Card title={t("domains.custom")}>
        <ul className="mb-4 space-y-3">
          {domains.map((d) => (
            <li key={d.id} className="rounded border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium" dir="ltr">{d.hostname}</span>
                <Badge tone={d.status === "verified" ? "green" : d.status === "failed" ? "red" : "amber"}>{d.status}</Badge>
              </div>
              {d.status !== "verified" && (
                <p className="mt-2 text-sm text-slate-600" dir="ltr">
                  {t("domains.instructions", { name: `${VERIFY_PREFIX}.${d.hostname}`, value: d.verificationToken, target })}
                </p>
              )}
              <div className="mt-2 flex gap-2">
                {d.status !== "verified" && (
                  <ActionForm action={verifyDomainAction.bind(null, slug, d.id)} messages={domainMsgs} className=""><SubmitButton className="btn-secondary">{t("domains.verify")}</SubmitButton></ActionForm>
                )}
                <ActionForm action={removeDomainAction.bind(null, slug, d.id)} messages={msgs} className=""><SubmitButton className="btn-danger">{t("common.delete")}</SubmitButton></ActionForm>
              </div>
            </li>
          ))}
        </ul>
        <ActionForm action={addDomainAction.bind(null, slug)} messages={msgs} resetOnSuccess className="flex items-end gap-2">
          <Field label={t("domains.add")} name="hostname"><input name="hostname" required placeholder="www.my-clinic.de" className="input" dir="ltr" /></Field>
          <SubmitButton>{t("domains.add")}</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
