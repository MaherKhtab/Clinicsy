import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { can } from "@/modules/rbac/policy";
import { pageContext } from "@/app/app/[clinic]/_page";
import { SETTINGS_GROUPS, settingsSections } from "@/features/clinic-settings/registry";
import { SETTINGS_ICONS } from "@/features/clinic-settings/sections";
import { ReadyPill, SoonPill } from "@/features/clinic-website/ui";

/** Settings hub: the sections by group (the settings sidebar lists the same); the ones without a backend open as disabled previews. */
export default async function SettingsPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { ctx, t: tt, base } = await pageContext(params);
  const t = (key: string, vars?: Record<string, string | number>) => tt(key as DictKey, vars);
  const sections = settingsSections((p) => can(ctx, p));
  return (
    <div className="@container text-ink" data-testid="cs-hub">
      <header>
        <h1 className="text-3xl font-semibold">{t("nav.settings")}</h1>
        <p className="mt-1 max-w-2xl text-muted">{t("cs.lead")}</p>
      </header>
      {SETTINGS_GROUPS.map((g) => {
        const list = sections.filter((s) => s.group === g);
        if (list.length === 0) return null;
        return (
          <section key={g} aria-labelledby={`csg-${g}`} className="mt-8">
            <h2 id={`csg-${g}`} className="mb-3 text-xl font-semibold">{t(`cs.group.${g}`)}</h2>
            <ul className="grid gap-3 @min-[40rem]:grid-cols-2 @min-[64rem]:grid-cols-3">
              {list.map((s) => {
                const Icon = SETTINGS_ICONS[s.id];
                return (
                  <li key={s.id}>
                    <Link href={`${base}/settings/${s.id}`} data-testid={`cs-tile-${s.id}`} className="group flex h-full items-start gap-4 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] transition-[translate,background-color] hover:-translate-y-0.5 hover:bg-sky/40">
                      <span className={s.ready ? "grid size-11 shrink-0 place-items-center rounded-2xl bg-sky text-primary" : "grid size-11 shrink-0 place-items-center rounded-2xl bg-ground text-muted"}><Icon aria-hidden className="size-5" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-semibold">{t(`cs.sec.${s.id}`)}{s.ready ? <ReadyPill text={t("site.ready")} /> : <SoonPill text={t("site.soon")} />}</span>
                        <span className="mt-1 block text-sm text-muted">{t(`cs.sec.${s.id}.desc`)}</span>
                      </span>
                      <ChevronLeft aria-hidden className="mt-3 size-5 shrink-0 text-muted ltr:-scale-x-100" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
