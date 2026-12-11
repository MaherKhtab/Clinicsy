import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, EmptyState, Field, NoPermission, PageHeader } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { listServices } from "@/modules/services/service";
import { formatMoney } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { pageContext } from "@/app/app/[clinic]/_page";
import { createServiceAction, toggleServiceAction, updateServiceAction } from "@/app/app/[clinic]/actions";

type S = Awaited<ReturnType<typeof listServices>>[number];

function ServiceFields({ t, s, currency }: { t: (k: DictKey) => string; s?: S; currency: string }) {
  return (
    <>
      <Field label={t("common.name")} name="name"><input name="name" required defaultValue={s?.name} className="input" /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("services.duration")} name="durationMinutes"><input name="durationMinutes" type="number" min={5} max={480} required defaultValue={s?.durationMinutes ?? 30} className="input" /></Field>
        <Field label={t("services.buffer")} name="bufferMinutes"><input name="bufferMinutes" type="number" min={0} max={120} defaultValue={s?.bufferMinutes ?? 0} className="input" /></Field>
        <Field label={`${t("services.price")} (${currency})`} name="price"><input name="price" type="number" min={0} step="0.01" defaultValue={s?.priceCents != null ? s.priceCents / 100 : ""} className="input" /></Field>
      </div>
      <Field label={t("services.description")} name="description"><textarea name="description" maxLength={1000} defaultValue={s?.description ?? ""} className="input" /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublic" defaultChecked={s?.isPublic ?? true} /> {t("services.public")}</label>
    </>
  );
}

export default async function ServicesPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, i18n, msgs } = await pageContext(params);
  if (!can(ctx, "services.manage")) return <NoPermission text={t("state.noPermission")} />;
  const services = await listServices(ctx);
  const cur = ctx.clinic.currency;
  return (
    <>
      <PageHeader title={t("nav.services")} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {services.length === 0 && <EmptyState text={t("state.empty")} />}
          {services.map((s) => (
            <Card key={s.id}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-medium">{s.name}</h2>
                  <p className="text-sm text-slate-600">{s.durationMinutes} {t("public.minutes")}{s.bufferMinutes ? ` + ${s.bufferMinutes}` : ""}{s.priceCents != null ? ` · ${formatMoney(s.priceCents, cur, i18n.intl)}` : ""}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!s.isPublic && <Badge>{t("services.notOnline")}</Badge>}
                  <Badge tone={s.isActive ? "green" : "slate"}>{t(s.isActive ? "common.active" : "common.inactive")}</Badge>
                  <ActionForm action={toggleServiceAction.bind(null, slug, s.id, !s.isActive)} messages={msgs} className="">
                    <SubmitButton className="btn-secondary">{t(s.isActive ? "common.deactivate" : "common.activate")}</SubmitButton>
                  </ActionForm>
                </div>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-teal-700">{t("common.edit")}</summary>
                <ActionForm action={updateServiceAction.bind(null, slug, s.id)} messages={msgs} className="mt-3 space-y-3">
                  <ServiceFields t={t} s={s} currency={cur} />
                  <SubmitButton>{t("common.save")}</SubmitButton>
                </ActionForm>
              </details>
            </Card>
          ))}
        </div>
        <Card title={t("services.new")}>
          <ActionForm action={createServiceAction.bind(null, slug)} messages={msgs} resetOnSuccess>
            <ServiceFields t={t} currency={cur} />
            <SubmitButton>{t("common.create")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
