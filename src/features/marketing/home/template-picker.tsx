"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type TemplateView = {
  key: string;
  name: string;
  serif: boolean;
  primary: string;
  accent: string;
  text: string;
  title: string;
  subtitle: string;
  cta: string;
  nav: string[];
  about: string;
};

/** Pick a template on one side, see it as a clinic website on the other. */
export function TemplatePicker({ templates, label, demo }: { templates: TemplateView[]; label: string; demo: string }) {
  const [key, setKey] = useState(templates[0]?.key);
  const tpl = templates.find((x) => x.key === key) ?? templates[0];
  if (!tpl) return null;
  return (
    <div>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {templates.map((x) => (
          <button
            key={x.key}
            type="button"
            role="radio"
            aria-checked={x.key === tpl.key}
            onClick={() => setKey(x.key)}
            className={cn("flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border px-4 text-sm font-medium transition-[background-color,border-color,translate] hover:-translate-y-px", x.key === tpl.key ? "border-ink bg-ink text-ground" : "border-line hover:border-field")}
          >
            <span className="size-4 rounded-full ring-2 ring-paper" style={{ background: x.primary }} aria-hidden="true" />
            {x.name}
          </button>
        ))}
      </div>

      <div aria-hidden="true" className="mt-5 overflow-hidden rounded-3xl border border-line" style={{ background: "#ffffff", color: tpl.text }}>
        <div className="flex items-center gap-1.5 border-b px-4 py-3" style={{ borderColor: tpl.accent }}>
          {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full" style={{ background: tpl.accent }} />)}
        </div>
        <div className={cn("min-h-[24rem] transition-colors duration-300", tpl.serif && "font-serif")}>
          <div className="flex items-center gap-5 px-6 py-4">
            <span className="size-8 rounded-lg" style={{ background: tpl.primary }} />
            <ul className="ms-auto hidden gap-5 text-sm opacity-70 sm:flex">{tpl.nav.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
          <div className="px-6 pt-6 pb-8 md:px-10" style={{ background: tpl.accent }}>
            <p className="max-w-[18ch] text-3xl leading-tight font-semibold md:text-4xl">{tpl.title}</p>
            <p className="mt-3 max-w-[44ch] opacity-75">{tpl.subtitle}</p>
            <span className="mt-6 inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-medium text-white" style={{ background: tpl.primary }}>{tpl.cta}</span>
          </div>
          <div className="grid gap-4 px-6 py-6 sm:grid-cols-3 md:px-10">
            <p className="text-sm leading-relaxed opacity-75 sm:col-span-2">{tpl.about}</p>
            <div className="grid gap-2">
              {[0, 1, 2].map((i) => <span key={i} className="h-3 rounded-full" style={{ background: tpl.accent, width: `${90 - i * 18}%` }} />)}
            </div>
          </div>
        </div>
      </div>

      <Link href="/site/demo" className="mt-5 inline-flex min-h-11 items-center font-medium text-primary underline decoration-transparent underline-offset-4 transition-[text-decoration-color] hover:decoration-current">{demo}</Link>
    </div>
  );
}
