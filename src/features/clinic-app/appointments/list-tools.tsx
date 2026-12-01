"use client";

import { Download, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Popover } from "radix-ui";
import { useRef, useState, useTransition } from "react";
import { button, field } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { cn } from "@/lib/utils";
import { setSearch } from "../actions";
import { useNotify } from "../shell";
import { listHref, type ListQuery } from "./query";

type Option = { id: string; name: string };

/** البحث يُرسل بالزر أو Enter، ولا يُكتب في الرابط لأنه قد يكون اسم مريض. */
export function SearchBox({ clinicId, value }: { clinicId: string; value: string }) {
  const t = useTranslations("appt");
  const notify = useNotify();
  const router = useRouter();
  const [q, setQ] = useState(value);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const run = (text: string) =>
    start(async () => {
      try {
        await setSearch(clinicId, text);
        router.refresh();
      } catch {
        notify(t("errors.network"), "bad");
      }
    });
  return (
    <form role="search" aria-busy={pending} onSubmit={(e) => { e.preventDefault(); run(q); }} className="flex gap-2">
      <label className="relative min-w-0 flex-1">
        <span className="sr-only">{t("search.label")}</span>
        <Search aria-hidden className="pointer-events-none absolute start-4 top-3 size-5 text-muted" strokeWidth={1.75} />
        <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} autoComplete="off" placeholder={t("search.label")} className={cn(field, "ps-12 pe-12 [&::-webkit-search-cancel-button]:hidden")} />
        {q && (
          <button type="button" aria-label={t("search.clear")} onClick={() => { setQ(""); input.current?.focus(); if (value) run(""); }} className="absolute end-0 top-0 grid size-11 cursor-pointer place-items-center rounded-xl text-muted hover:text-ink">
            <X aria-hidden className="size-5" />
          </button>
        )}
      </label>
      <button disabled={pending} className={button("quiet", "rounded-full")}>{t("search.submit")}</button>
    </form>
  );
}

export function Filters({ query, doctors, services, branches }: { query: ListQuery; doctors: Option[]; services: Option[]; branches: Option[] }) {
  const t = useTranslations("appt");
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (change: Partial<ListQuery>) => start(() => router.replace(listHref(query, change), { scroll: false }));
  const selects = [["doctor", doctors], ["service", services], ["branch", branches]] as const;
  const shown = selects.filter(([, list]) => list.length > 1);
  return (
    <div role="group" aria-label={t("filter.label")} aria-busy={pending} className={cn("grid grid-cols-2 gap-3 transition-opacity @min-[56rem]:flex", pending && "opacity-60")}>
      {(["from", "to"] as const).map((name) => (
        <label key={name} className="grid min-w-0 flex-1 gap-1 text-sm text-muted">
          {t(`period.${name}`)}
          <DateField name={name} value={query[name]} empty={t("period.pick")} min={name === "to" ? query.from || undefined : undefined} max={name === "from" ? query.to || undefined : undefined} onChange={(v) => go({ [name]: v })} className="text-base" />
        </label>
      ))}
      {shown.map(([name, list], i) => (
        <label key={name} className={cn("grid min-w-0 flex-1 gap-1 text-sm text-muted", shown.length % 2 === 1 && i === shown.length - 1 && "col-span-2")}>
          {t(`filter.${name}`)}
          <select value={query[name]} onChange={(e) => go({ [name]: e.target.value })} className={cn(field, "select-arrow text-base")}>
            <option value="">{t("filter.any")}</option>
            {list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}

export function ExportButton({ clinicId, query, total, max, last }: { clinicId: string; query: ListQuery; total: number; max: number; last: string | null }) {
  const t = useTranslations("appt.export");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger disabled={total === 0} className={button("quiet", "rounded-full")}><Download aria-hidden className="size-5" strokeWidth={1.75} />{t("open")}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={16} aria-label={t("title")} className="z-50 grid w-[min(23rem,calc(100vw-2rem))] gap-3 rounded-[20px] border border-line bg-paper p-5 shadow-[0_16px_40px_-16px_rgb(14_28_47/.45)]">
          <h3 className="text-lg font-semibold">{t("title")}</h3>
          <p>{t("body")} <strong className="font-medium">{t("safe")}</strong></p>
          <p>{total > max ? t("limit", { max, n: total }) : t("rows", { n: total })}</p>
          <p className="text-sm text-muted">{t("logged")} {last}</p>
          {/* يُغلق بعد مهلة، لأن إزالة النموذج فوراً تلغي إرساله. المتصفح ينزّل الملف، والخادم يعيد فحص الصلاحية. */}
          <form method="post" action="/workspace/appointments/export" onSubmit={() => { window.setTimeout(() => { setOpen(false); router.refresh(); }, 1200); }}>
            <input type="hidden" name="clinicId" value={clinicId} />
            {Object.entries(query).map(([k, v]) => <input key={k} type="hidden" name={k} value={String(v)} />)}
            <button className={button("primary", "w-full rounded-full")}>{t("submit")}</button>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
