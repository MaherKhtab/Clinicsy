"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { firstTemplate, usePickShape } from "./specialty-stage";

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
  const [key, setKey] = useState(firstTemplate);
  const pickShape = usePickShape();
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
            onClick={() => { setKey(x.key); pickShape(x.key); }}
            className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-medium whitespace-nowrap transition-colors active:bg-sky", x.key === tpl.key ? "border-primary bg-sky" : "border-line hover:border-field")}
          >
            <span className="size-4 rounded-full ring-2 ring-paper" style={{ background: x.primary }} aria-hidden="true" />
            {x.name}
          </button>
        ))}
      </div>

      <div aria-hidden="true" className="mt-5 overflow-hidden rounded-2xl border border-line bg-(--template-paper)" style={{ color: tpl.text }}>
        <div className={cn("flex min-h-[26rem] flex-col transition-colors duration-300", tpl.serif && "font-serif")}>
          <div className="flex items-center gap-5 px-6 py-4">
            <span className="size-8 rounded-lg" style={{ background: tpl.primary }} />
            <ul className="ms-auto hidden gap-5 text-sm opacity-70 sm:flex">{tpl.nav.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
          <div className="flex-1 px-6 pt-8 pb-8 md:px-10" style={{ background: tpl.accent }}>
            <p className="max-w-[18ch] text-3xl leading-tight font-semibold md:text-4xl">{tpl.title}</p>
            <p className="mt-3 max-w-[44ch] opacity-75">{tpl.subtitle}</p>
            <span className="mt-6 inline-flex min-h-11 items-center rounded-xl px-5 text-sm font-medium text-(--template-paper)" style={{ background: tpl.primary }}>{tpl.cta}</span>
          </div>
          <p className="max-w-[60ch] px-6 py-6 text-sm leading-relaxed opacity-75 md:px-10">{tpl.about}</p>
        </div>
      </div>

      <Link href="/site/demo" className="mt-5 inline-flex min-h-11 items-center font-medium text-primary underline decoration-transparent underline-offset-4 transition-[text-decoration-color] hover:decoration-current">{demo}</Link>
    </div>
  );
}
