"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dashboardHref, type DashboardQuery } from "../query";

type Option = { id: string; name: string };

export function CalendarFilters({ query, base, doctors, branches, statuses }: { query: DashboardQuery; base?: string; doctors: Option[]; branches: Option[]; statuses: Option[] }) {
  const t = useTranslations("app.cal");
  const router = useRouter();
  const [pending, start] = useTransition();
  // قائمة بخيار واحد لا تصفّي شيئاً، فلا تُعرض.
  const controls = [
    { name: "doctor", any: t("anyDoctor"), list: doctors },
    { name: "branch", any: t("anyBranch"), list: branches },
    { name: "status", any: t("anyStatus"), list: statuses },
  ].filter((c) => c.list.length > 1) as { name: "doctor" | "branch" | "status"; any: string; list: Option[] }[];
  return (
    <div aria-busy={pending} className={cn("mt-4 grid gap-3 transition-opacity sm:flex", pending && "opacity-60")}>
      {controls.map((c) => (
        <label key={c.name} className="grid min-w-0 flex-1 gap-1 text-sm text-muted">
          {t(c.name)}
          <select value={query[c.name]} onChange={(e) => start(() => router.replace(dashboardHref(query, { [c.name]: e.target.value }, "", base), { scroll: false }))} className={cn(field, "select-arrow text-base")}>
            <option value="">{c.any}</option>
            {c.list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}
