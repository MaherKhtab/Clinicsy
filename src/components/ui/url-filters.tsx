"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { buildHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { button, field } from "./button";
import { DateField } from "./date-field";

export type FilterControl =
  | { type: "select"; name: string; label: string; options: [value: string, label: string][]; any?: string }
  | { type: "date"; name: "from" | "to"; label: string };

type Values = Record<string, string | number>;

/** فلاتر محفوظة في الرابط. نموذج GET عادي يعمل بلا JavaScript، ومعه تُطبّق فوراً. */
export function UrlFilters({ base, values, defaults = {}, search, label, controls, hidden = [] }: {
  base: string; values: Values; defaults?: Values; search: string; label: string; controls: FilterControl[]; hidden?: string[];
}) {
  const t = useTranslations("clinics");
  const id = useId();
  const router = useRouter();
  const [pending, start] = useTransition();
  const query = String(values.q ?? "");
  const [q, setQ] = useState(query);
  const sent = useRef(query);
  const timer = useRef<number>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(values);
  // أثناء انتقال معلّق تبقى القيم القديمة في props، فلا تُستعاد إلا عندما يتغير الرابط فعلاً.
  const stamp = JSON.stringify(values);
  const applied = useRef(stamp);
  if (applied.current !== stamp) {
    applied.current = stamp;
    latest.current = values;
  }

  // تغيّر الرابط من الخارج (رجوع، مسح الفلاتر) يحدّث الحقل، وكتابة المستخدم الجارية لا تُمحى.
  useEffect(() => {
    if (query !== sent.current) {
      sent.current = query;
      setQ(query);
    }
  }, [query]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const apply = (change: Values) => {
    window.clearTimeout(timer.current);
    const text = (input.current?.value ?? "").trim();
    sent.current = text;
    latest.current = { ...latest.current, q: text, ...change };
    start(() => router.replace(buildHref(base, latest.current, {}, defaults), { scroll: false }));
  };
  const type = (value: string) => {
    setQ(value);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => apply({}), 300);
  };
  const clear = () => {
    setQ("");
    if (input.current) input.current.value = "";
    apply({ q: "" });
    input.current?.focus();
  };

  return (
    <form role="search" action={base} aria-label={label} aria-busy={pending} onSubmit={(e) => { e.preventDefault(); apply({}); }}>
      {hidden.map((name) => values[name] ? <input key={name} type="hidden" name={name} value={values[name]} /> : null)}
      <div className="relative">
        <label htmlFor={id} className="sr-only">{search}</label>
        <Search aria-hidden className="pointer-events-none absolute start-4 top-3.5 size-5 text-muted" strokeWidth={1.75} />
        <input
          ref={input}
          id={id}
          type="search"
          name="q"
          maxLength={100}
          autoComplete="off"
          value={q}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && q && (e.preventDefault(), clear())}
          placeholder={search}
          className={cn(field, "h-12 ps-12 pe-12 [&::-webkit-search-cancel-button]:hidden")}
        />
        {q && (
          <button type="button" onClick={clear} aria-label={t("search.clear")} className="absolute end-0.5 top-0.5 grid size-11 cursor-pointer place-items-center rounded-xl text-muted hover:text-ink">
            <X aria-hidden className="size-5" />
          </button>
        )}
      </div>
      <div className={cn("mt-3 grid grid-cols-2 gap-3 transition-opacity @3xl:flex", pending && "opacity-60")}>
        {controls.map((c, i) => (
          <label key={c.name} className={cn("grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-1 text-sm text-muted", controls.length % 2 === 1 && i === controls.length - 1 && "col-span-2")}>
            {c.label}
            {c.type === "date" ? (
              <DateField
                name={c.name}
                value={String(values[c.name])}
                empty={t("filters.pick")}
                min={c.name === "to" ? String(values.from) || undefined : undefined}
                max={c.name === "from" ? String(values.to) || undefined : undefined}
                onChange={(v) => apply({ [c.name]: v })}
                className="text-base"
              />
            ) : (
              <select name={c.name} value={values[c.name]} onChange={(e) => apply({ [c.name]: e.target.value })} className={cn(field, "select-arrow text-base")}>
                {c.any && <option value="">{c.any}</option>}
                {c.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>
            )}
          </label>
        ))}
      </div>
      <noscript><button className={button("quiet", "mt-3")}>{t("search.submit")}</button></noscript>
    </form>
  );
}
