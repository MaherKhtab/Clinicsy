import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { alertText } from "@/features/clinic-app/alert-text";
import { alerts, scope, todayCards } from "@/features/clinic-app/compute";
import { localize, localName } from "@/features/clinic-app/content-i18n";
import { can } from "@/features/clinic-app/contract";
import { ClinicShell } from "@/features/clinic-app/shell";
import { requireCurrent } from "@/features/clinic-app/store";
import { Topbar, type Notice } from "@/features/clinic-app/topbar";
import { getPrefs } from "@/lib/prefs.server";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const [{ user, list, member, workspace: raw }, { sidebar }, t, locale] = await Promise.all([requireCurrent(), getPrefs(), getTranslations("app"), getLocale()]);
  const workspace = localize(raw, locale);
  const cards = todayCards(scope(workspace, member));
  const notices: Notice[] = [];
  if (cards.pending) notices.push({ id: "pending", title: t("top.pendingToday", { n: cards.pending }), href: "/workspace/dashboard?status=pending#calendar" });
  if (cards.pendingLater) notices.push({ id: "later", title: t("top.pendingLater", { n: cards.pendingLater }), href: "/workspace/dashboard?view=month&status=pending#calendar" });
  if (can.alerts(member.role)) notices.push(...alerts(workspace).map((a) => ({ id: a.id, href: a.href, ...alertText(t, a) })));
  return (
    <ClinicShell
      key={member.clinicId}
      role={member.role}
      initialCollapsed={sidebar === "collapsed"}
      topbar={<Topbar clinics={list.map((m) => ({ id: m.clinicId, name: localName(m.name, locale), city: localName(m.city, locale), role: m.role }))} current={member.clinicId} user={user.name} notices={notices} />}
    >
      {children}
    </ClinicShell>
  );
}
