"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { calHref, type CalQuery } from "./calendar";

type Option = { id: string; name: string };

/** Doctor, branch and status, applied on change (no apply button), as in the workspace. A list with one option is hidden. */
export function CalendarFilters({ query, base, doctors, branches, statuses }: { query: CalQuery; base: string; doctors: Option[]; branches: Option[]; statuses: Option[] }) {
  const t = useTranslations("app.cal");
  const router = useRouter();
  const [pending, start] = useTransition();
  const controls = ([
    { name: "doctor", any: t("anyDoctor"), list: doctors },
    { name: "branch", any: t("anyBranch"), list: branches },
    { name: "status", any: t("anyStatus"), list: statuses },
  ] as const).filter((c) => c.list.length > 1);
  return (
    <div aria-busy={pending} className={cn("mt-4 grid gap-3 transition-opacity sm:flex", pending && "opacity-60")} data-testid="cal-filters">
      {controls.map((c) => (
        <label key={c.name} className="grid min-w-0 flex-1 gap-1 text-sm text-muted">
          {t(c.name)}
          <select value={query[c.name]} onChange={(e) => start(() => router.replace(calHref(base, query, { [c.name]: e.target.value }), { scroll: false }))} className={cn(field, "select-arrow text-base")}>
            <option value="">{c.any}</option>
            {c.list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}
