"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { button, field } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { cn } from "@/lib/utils";
import { apSearchAction } from "@/app/app/[clinic]/actions";
import { apHref, type ApQuery } from "./query";

type Option = { id: string; name: string };

/** Sent with the button or Enter and kept in a cookie, never in the URL: it is often a patient's name. */
export function SearchBox({ slug, value, texts, action, testId = "ap-search" }: {
  slug: string; value: string; texts: { label: string; submit: string; clear: string };
  /** Stores the text (a cookie, never the URL); the appointment search by default. */
  action?: (text: string) => Promise<void>; testId?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(value);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const run = (text: string) => start(async () => { await (action ? action(text) : apSearchAction(slug, text)); router.refresh(); });
  return (
    <form role="search" data-testid={testId} aria-busy={pending} onSubmit={(e) => { e.preventDefault(); run(q); }} className="flex gap-2">
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">{texts.label}</span>
        <Search aria-hidden className="pointer-events-none absolute start-4 top-3 size-5 text-muted" strokeWidth={1.75} />
        <input
          ref={input} type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} minLength={2} maxLength={80} autoComplete="off" placeholder={texts.label}
          className={cn(field, "ps-12 pe-12 [&::-webkit-search-cancel-button]:hidden")}
        />
        {q && (
          <button type="button" aria-label={texts.clear} onClick={() => { setQ(""); input.current?.focus(); if (value) run(""); }} className="absolute end-0 top-0 grid size-11 cursor-pointer place-items-center rounded-xl text-muted hover:text-ink">
            <X aria-hidden className="size-5" />
          </button>
        )}
      </label>
      <button disabled={pending} className={button("quiet", "rounded-full")}>{texts.submit}</button>
    </form>
  );
}

type FilterTexts = { label: string; from: string; to: string; pick: string; any: string; doctor: string; service: string; branch: string };

/** Date range and selects; each change replaces the URL (no patient data in it). */
export function Filters({ base, query, doctors, services, branches, texts }: {
  base: string; query: ApQuery; doctors: Option[] | null; services: Option[]; branches: Option[]; texts: FilterTexts;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (change: Partial<ApQuery>) => start(() => router.replace(apHref(base, query, change), { scroll: false }));
  const selects = ([["doctor", doctors ?? []], ["service", services], ["branch", branches]] as const).filter(([, list]) => list.length > 1);
  return (
    <div role="group" aria-label={texts.label} aria-busy={pending} className={cn("grid grid-cols-2 gap-3 transition-opacity @min-[56rem]:flex", pending && "opacity-60")}>
      {(["from", "to"] as const).map((name) => (
        <label key={name} className="grid min-w-0 flex-1 gap-1 text-sm text-muted">
          {texts[name]}
          <DateField name={name} value={query[name]} empty={texts.pick} min={name === "to" ? query.from || undefined : undefined} max={name === "from" ? query.to || undefined : undefined} onChange={(v) => go({ [name]: v })} className="text-base" />
        </label>
      ))}
      {selects.map(([name, list], i) => (
        <label key={name} className={cn("grid min-w-0 flex-1 gap-1 text-sm text-muted", selects.length % 2 === 1 && i === selects.length - 1 && "col-span-2")}>
          {texts[name]}
          <select value={query[name]} onChange={(e) => go({ [name]: e.target.value })} className={cn(field, "select-arrow text-base")}>
            <option value="">{texts.any}</option>
            {list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}
