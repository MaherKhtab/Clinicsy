"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { button } from "@/components/ui/button";

type Texts = {
  title: string; lead: string; status: string; password: string; show: string;
  save: string; toggle: string; preparing: string; preview: string;
};

/**
 * "Password to lock or activate the website" card. UI only: the site-lock backend does not exist yet
 * (see spec 2026-12-12-clinic-home-design.md), so the buttons are disabled and say so; nothing is saved.
 */
export function LockCard({ open, texts, previewHref }: { open: boolean; texts: Texts; previewHref: string }) {
  const [shown, setShown] = useState(false);
  return (
    <section aria-labelledby="lock-title" className="mb-5 rounded-2xl border border-line bg-paper p-5 text-ink">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky text-primary"><KeyRound className="size-5" aria-hidden="true" /></span>
          <div>
            <h2 id="lock-title" className="text-lg font-semibold">{texts.title}</h2>
            <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-muted">{texts.lead}</p>
          </div>
        </div>
        <span className="flex items-center gap-2 rounded-full bg-ground px-3 py-1.5 text-sm font-medium">
          <span className={cn("size-2.5 rounded-full", open ? "bg-good-ink" : "bg-bad-ink")} aria-hidden="true" />
          {texts.status}
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label htmlFor="lock-password" className="text-sm font-medium">{texts.password}</label>
          <div className="relative mt-1.5">
            <input id="lock-password" type={shown ? "text" : "password"} autoComplete="new-password" dir="ltr"
              className="block min-h-11 w-full rounded-xl border border-field bg-paper px-4 pe-11 text-ink outline-none transition-shadow focus:border-primary focus:ring-4 focus:ring-sky rtl:text-end" />
            <button type="button" onClick={() => setShown((s) => !s)} aria-label={texts.show} aria-pressed={shown}
              className="absolute inset-y-0 end-0 grid w-11 cursor-pointer place-items-center rounded-e-xl text-muted hover:text-ink">
              {shown ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <button type="button" disabled aria-describedby="lock-preparing" className={button("quiet", "min-h-11")}>{texts.save}</button>
        <button type="button" disabled aria-describedby="lock-preparing" className={button("primary", "min-h-11")}>
          <Lock className="size-4" aria-hidden="true" />{texts.toggle}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p id="lock-preparing" className="rounded-lg bg-warn px-3 py-1.5 text-warn-ink">{texts.preparing}</p>
        <Link href={previewHref} className="font-medium text-primary underline-offset-4 hover:underline">{texts.preview}</Link>
      </div>
    </section>
  );
}
