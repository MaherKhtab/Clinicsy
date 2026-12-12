import type { ReactNode } from "react";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { can } from "@/modules/rbac/policy";
import { requireUser } from "@/modules/auth/session";
import { pageContext } from "@/app/app/[clinic]/_page";
import { SETTINGS_GROUPS, settingsSections } from "@/features/clinic-settings/registry";
import { SettingsNav } from "@/features/clinic-settings/nav";

/** Settings area: its own sidebar (search card + sections) next to the page. */
export default async function SettingsLayout({ children, params }: { children: ReactNode; params: Promise<{ clinic: string }> }) {
  const [{ ctx, t: tt, base }, user] = await Promise.all([pageContext(params), requireUser()]);
  const t = (key: string) => tt(key as DictKey);
  const open = settingsSections((p) => can(ctx, p));
  const groups = SETTINGS_GROUPS.map((g) => ({
    id: g, label: t(`cs.group.${g}`),
    items: open.filter((s) => s.group === g).map((s) => ({ id: s.id, label: t(`cs.sec.${s.id}`), desc: t(`cs.sec.${s.id}.desc`), ready: s.ready, href: `${base}/settings/${s.id}` })),
  })).filter((g) => g.items.length > 0);
  return (
    // On wide screens the settings sidebar sits flush against the main one: the grid cancels <main>'s padding
    // on that side and the top/bottom, and the page column puts it back.
    <div className="grid items-start gap-6 lg:-my-8 lg:-ms-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-0">
      <SettingsNav groups={groups} home={`${base}/settings`} back={base} user={{ name: user.fullName, email: user.email }} texts={{
        title: t("nav.settings"), back: t("cs.back"), placeholder: t("cs.search"), empty: t("cs.searchEmpty"),
        soon: t("site.soon"), overview: t("cs.overview"), sections: t("cs.sections"),
      }} />
      <div className="min-w-0 lg:ps-10 lg:py-8">{children}</div>
    </div>
  );
}
