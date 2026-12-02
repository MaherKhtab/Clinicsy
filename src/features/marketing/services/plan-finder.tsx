"use client";

import { Check, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { cta } from "../home/ui";

/** A plan's limits as the entitlement guard reads them: null = no limit, false = not in the plan. */
export type FinderPlan = { key: string; name: string; price: string; branches: number | null | false; doctors: number | null | false; staff: number | null | false; domain: boolean };
type Labels = Record<"locations" | "doctors" | "staff" | "domain" | "less" | "more" | "result" | "perMonth" | "none" | "contact" | "compare" | "start", string>;

const fits = (limit: number | null | false, n: number) => limit !== false && (limit === null || n <= limit);

/**
 * "Customize your plan": the visitor sets the clinic's size and sees the cheapest plan whose
 * limits (from plan_features, the same rows assertWithinLimit checks) hold it.
 */
export function PlanFinder({ plans, labels, startHref }: { plans: FinderPlan[]; labels: Labels; startHref: string }) {
  const [size, setSize] = useState({ locations: 1, doctors: 2, staff: 3 });
  const [domain, setDomain] = useState(false);
  const match = plans.find((p) => fits(p.branches, size.locations) && fits(p.doctors, size.doctors) && fits(p.staff, size.staff) && (!domain || p.domain));

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
      <div className="grid content-start gap-3 rounded-3xl border border-line bg-paper p-6 md:p-8">
        {(["locations", "doctors", "staff"] as const).map((k) => (
          <div key={k} className="flex items-center justify-between gap-4 border-b border-line pb-3 last:border-0">
            <span id={`pf-${k}`} className="font-medium">{labels[k]}</span>
            <div className="flex items-center gap-2" role="group" aria-labelledby={`pf-${k}`}>
              <button type="button" aria-label={`${labels.less}: ${labels[k]}`} disabled={size[k] <= 1} onClick={() => setSize((s) => ({ ...s, [k]: Math.max(1, s[k] - 1) }))} className="grid size-10 place-items-center rounded-xl border border-line transition-colors hover:bg-ground active:scale-95 disabled:opacity-40">
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <output aria-live="polite" className="w-10 text-center text-lg font-semibold tabular-nums">{size[k]}</output>
              <button type="button" aria-label={`${labels.more}: ${labels[k]}`} disabled={size[k] >= 99} onClick={() => setSize((s) => ({ ...s, [k]: Math.min(99, s[k] + 1) }))} className="grid size-10 place-items-center rounded-xl border border-line transition-colors hover:bg-ground active:scale-95 disabled:opacity-40">
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        <label className="flex cursor-pointer items-center justify-between gap-4 pt-1">
          <span className="font-medium">{labels.domain}</span>
          <input type="checkbox" checked={domain} onChange={(e) => setDomain(e.target.checked)} className="size-5 accent-[var(--primary)]" />
        </label>
      </div>

      <div aria-live="polite" className="grid content-start gap-3">
        {plans.map((p) => {
          const on = p.key === match?.key;
          return (
            <div key={p.key} className={cn("flex items-center gap-4 rounded-2xl border p-5 transition-colors duration-200", on ? "border-primary bg-sky/45" : "border-line bg-paper opacity-60")}>
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", on ? "bg-primary text-on-primary" : "border border-line")}>{on && <Check className="size-4" aria-hidden="true" />}</span>
              <span className="min-w-0">
                <span className="block font-semibold">{p.name}</span>
                {on && <span className="block text-sm text-primary">{labels.result}</span>}
              </span>
              <span className="ms-auto text-end">
                <span className="block text-xl font-semibold tabular-nums">{p.price}</span>
                <span className="block text-xs text-muted">{labels.perMonth}</span>
              </span>
            </div>
          );
        })}
        {!match && <p role="status" className="rounded-2xl bg-warn px-5 py-4 text-warn-ink">{labels.none} <Link href="/contact" className="font-medium underline underline-offset-4">{labels.contact}</Link></p>}
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Link href={startHref} className={cta("primary", "px-6")}>{labels.start}</Link>
          <Link href="/pricing" className={cta("quiet", "px-6")}>{labels.compare}</Link>
        </div>
      </div>
    </div>
  );
}
