import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can } from "@/modules/rbac/policy";
import { listServices } from "@/modules/services/service";
import { serviceLinks } from "@/features/clinic-manage/section-links";
import { MgHeader, Soon, shell } from "@/features/clinic-manage/ui";

/**
 * Service categories: there is no category field in the database yet, so this is a disabled preview with sample
 * groups over the clinic's real services (logged in the frontend-without-backend list).
 */
export default async function ServiceCategoriesPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ ctx, t, base }, tm] = await Promise.all([pageContext(params), getTranslations("mg")]);
  if (!can(ctx, "services.manage")) return <NoPermission text={t("state.noPermission")} />;
  const services = (await listServices(ctx)).filter((s) => s.isActive);
  const groups = (["a", "b", "c"] as const).map((k, i) => ({ key: k, name: tm(`sv.categories.sample.${k}`), items: services.filter((_, j) => j % 3 === i) }));
  return (
    <div className="@container text-ink" data-testid="mg-service-categories">
      <MgHeader title={<span className="inline-flex flex-wrap items-center gap-3">{tm("sv.categories.title")}<Soon text={tm("c.soon")} /></span>} lead={tm("sv.categories.lead")} links={serviceLinks(base, tm, "categories")} />
      <p className="mt-6 rounded-2xl bg-warn px-5 py-3 text-warn-ink">{tm("sv.categories.soon")}</p>
      <div aria-disabled="true" className="mt-4 grid gap-4 opacity-70 select-none @min-[48rem]:grid-cols-3">
        {groups.map((g) => (
          <section key={g.key} aria-label={g.name} className={shell}>
            <h2 className="flex items-center justify-between gap-2 text-lg font-semibold">{g.name}<span className="text-sm font-normal text-muted tabular-nums">{g.items.length}</span></h2>
            <ul className="mt-3 grid gap-2">
              {g.items.map((s) => <li key={s.id} className="rounded-xl bg-ground/60 px-3 py-2"><bdi>{s.name}</bdi></li>)}
              {g.items.length === 0 && <li className="text-muted">{tm("sv.categories.uncategorized")}</li>}
            </ul>
          </section>
        ))}
      </div>
      <button type="button" disabled className={cn(button("quiet", "mt-4 rounded-full"), "cursor-not-allowed")}><Plus aria-hidden className="size-5" strokeWidth={1.75} />{tm("sv.categories.title")} · {tm("c.soon")}</button>
    </div>
  );
}
