import { getLocale, getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { button, field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { updateServiceAction } from "@/app/app/[clinic]/actions";
import { can } from "@/modules/rbac/policy";
import { listServices } from "@/modules/services/service";
import { ptFormat } from "@/features/clinic-patients/format";
import { serviceLinks } from "@/features/clinic-manage/section-links";
import { MgHeader, Pill, shell } from "@/features/clinic-manage/ui";

/**
 * Price, duration and buffer of every service, each row saved on its own through updateServiceAction. The other
 * fields (name, description, website visibility) go along hidden, unchanged, because the action takes the whole service.
 */
export default async function ServicePricesPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ slug, ctx, t, msgs, base }, tm, locale] = await Promise.all([pageContext(params), getTranslations("mg"), getLocale()]);
  if (!can(ctx, "services.manage")) return <NoPermission text={t("state.noPermission")} />;
  const f = ptFormat(locale, ctx.clinic.timezone);
  const services = await listServices(ctx);
  const num = cn(field, "h-10 w-full min-w-0 tabular-nums");
  return (
    <div className="@container text-ink" data-testid="mg-service-prices">
      <MgHeader title={tm("sv.prices.title")} lead={tm("sv.prices.lead")} links={serviceLinks(base, tm, "prices")} />
      <section aria-label={tm("sv.prices.title")} className={cn(shell, "mt-6")}>
        {services.length === 0 ? <Empty>{tm("sv.empty")}</Empty> : (
          <ul>
            {services.map((s) => (
              <li key={s.id} className="border-t border-line/50 py-4 first:border-0 first:pt-0">
                <ActionForm action={updateServiceAction.bind(null, slug, s.id)} messages={msgs} className="grid items-end gap-3 @min-[52rem]:grid-cols-[minmax(0,1fr)_8rem_8rem_10rem_auto]">
                  <input type="hidden" name="name" value={s.name} />
                  <input type="hidden" name="description" value={s.description ?? ""} />
                  {s.isPublic && <input type="hidden" name="isPublic" value="on" />}
                  <p className="flex min-w-0 flex-wrap items-center gap-2 self-center">
                    <a href={`${base}/services/${s.id}`} className="truncate font-medium underline-offset-4 hover:underline"><bdi>{s.name}</bdi></a>
                    {!s.isActive && <Pill tone="muted">{tm("c.inactive")}</Pill>}
                  </p>
                  <div className="grid grid-cols-3 gap-3 @min-[52rem]:contents">
                    <label className="grid gap-1 text-sm text-muted">{tm("sv.f.duration")}<input name="durationMinutes" type="number" lang="en" inputMode="numeric" required min={5} max={480} step={5} defaultValue={s.durationMinutes} className={cn(num, "text-base text-ink")} /></label>
                    <label className="grid gap-1 text-sm text-muted">{tm("sv.f.buffer")}<input name="bufferMinutes" type="number" lang="en" inputMode="numeric" min={0} max={120} step={5} defaultValue={s.bufferMinutes} className={cn(num, "text-base text-ink")} /></label>
                    <label className="grid gap-1 text-sm text-muted">{tm("sv.f.price", { cur: ctx.clinic.currency })}<input name="price" type="number" lang="en" inputMode="decimal" min={0} max={100000} step="0.01" placeholder={tm("sv.noPrice")} defaultValue={s.priceCents != null ? s.priceCents / 100 : ""} className={cn(num, "text-base text-ink")} /></label>
                  </div>
                  <SubmitButton className={button("quiet", "h-10 min-h-10 rounded-full px-5")}>{tm("c.save")}</SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-sm text-muted">{tm("sv.f.priceHint")} · {tm("sv.found", { n: f.n(services.length) })}</p>
      </section>
    </div>
  );
}
