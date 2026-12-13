"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { SitePreview } from "@/components/website-editor-preview";
import { button, field } from "@/components/ui/button";
import { SECTION_GUIDE } from "@/features/clinic-website/section-guide";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import type { Locale, Localized, Section, SectionType, WebsiteDraft } from "@/modules/website/sections";
import type { SiteBase } from "@/modules/website/service";
import { draftSnapshot } from "@/modules/website/templates";

type Labels = Record<
  "saveDraft" | "publish" | "theme" | "font" | "locales" | "defaultLocale" | "visible" | "moveUp" | "moveDown" |
  "addSection" | "delete" | "draftSaved" | "published" | "unsaved" | "error" | "planLimit" |
  "tabEdit" | "tabPreview" | "previewTitle" | "clickToEdit" | "open", string>;

/** Plain-language help per section, built on the server (copy + permitted link). */
export type SectionHelp = Record<SectionType, { desc: string; managed?: { text: string; href?: string } }>;

const PRESETS = ["teal", "blue", "rose", "violet", "slate"] as const;
const TYPES: SectionType[] = ["hero", "about", "services", "doctors", "hours", "booking", "faq", "testimonials", "contact"];
const LOCALE_NAMES: Record<Locale, string> = { ar: "العربية", de: "Deutsch", en: "English" };
const area = cn(field, "h-auto min-h-24 py-2");

/** Which localized text fields each section type exposes (keeps the editor schema-driven, no free HTML). */
const TEXT_FIELDS: Record<SectionType, { key: string; multiline?: boolean }[]> = {
  hero: [{ key: "title" }, { key: "subtitle", multiline: true }, { key: "ctaLabel" }],
  about: [{ key: "title" }, { key: "body", multiline: true }],
  services: [{ key: "title" }, { key: "intro", multiline: true }],
  doctors: [{ key: "title" }, { key: "intro", multiline: true }],
  hours: [{ key: "title" }],
  booking: [{ key: "title" }, { key: "body", multiline: true }, { key: "ctaLabel" }],
  faq: [{ key: "title" }],
  testimonials: [{ key: "title" }],
  contact: [{ key: "title" }, { key: "body", multiline: true }],
};

function newSection(type: SectionType, existing: Section[]): Section {
  let n = 1;
  while (existing.some((s) => s.id === `${type}-${n}`)) n++;
  const id = existing.some((s) => s.id === type) ? `${type}-${n}` : type;
  const empty: Localized = {};
  const base = { id, visible: true } as const;
  switch (type) {
    case "hero": return { ...base, type, title: empty, subtitle: empty, ctaLabel: empty };
    case "about": return { ...base, type, title: empty, body: empty };
    case "services": case "doctors": return { ...base, type, title: empty, intro: empty };
    case "hours": return { ...base, type, title: empty };
    case "booking": return { ...base, type, title: empty, body: empty, ctaLabel: empty };
    case "faq": return { ...base, type, title: empty, items: [] };
    case "testimonials": return { ...base, type, title: empty, items: [] };
    case "contact": return { ...base, type, title: empty, body: empty };
  }
}

export function WebsiteEditor({
  initial, maxLocales, labels, text, save, publishAction, site, templateKey, help, placeholders,
}: {
  initial: WebsiteDraft;
  maxLocales: number;
  labels: Labels;
  /** translated field / section names: "field.<key>", "section.<type>" */
  text: Record<string, string>;
  save: (json: string) => Promise<ActionState>;
  publishAction?: () => Promise<ActionState>;
  /** clinic + live catalogue the preview renders with */
  site: SiteBase;
  templateKey: string;
  help: SectionHelp;
  /** "<field>" → example text */
  placeholders: Record<string, string>;
}) {
  const [draft, setDraft] = useState<WebsiteDraft>(initial);
  const [editLocale, setEditLocale] = useState<Locale>(initial.defaultLocale);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [openId, setOpenId] = useState<string | undefined>(initial.sections[0]?.id);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [pending, start] = useTransition();

  const update = (fn: (d: WebsiteDraft) => WebsiteDraft) => { setDraft((d) => fn(structuredClone(d))); setDirty(true); setMsg(null); };
  const setSection = (i: number, s: Section) => update((d) => { d.sections[i] = s; return d; });
  const setText = (i: number, key: string, value: string) => update((d) => {
    const s = d.sections[i] as unknown as Record<string, Localized>;
    s[key] = { ...(s[key] ?? {}), [editLocale]: value };
    return d;
  });
  const move = (i: number, dir: -1 | 1) => update((d) => {
    const j = i + dir;
    if (j < 0 || j >= d.sections.length) return d;
    [d.sections[i], d.sections[j]] = [d.sections[j]!, d.sections[i]!];
    return d;
  });
  /** Open a section's card from the preview and bring it into view. */
  const pick = (id: string) => {
    setOpenId(id);
    setTab("edit");
    requestAnimationFrame(() => document.getElementById(`sec-${id}`)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  const report = (r: ActionState, okText: string) => {
    if (r?.ok) setMsg({ ok: true, text: okText });
    else setMsg({ ok: false, text: r?.error === "PLAN_LIMIT" ? labels.planLimit : `${labels.error}${r?.fieldErrors ? ` (${Object.keys(r.fieldErrors).join(", ")})` : ""}` });
  };
  const doSave = () => start(async () => { const r = await save(JSON.stringify(draft)); report(r, labels.draftSaved); if (r?.ok) setDirty(false); });
  const doPublish = () => start(async () => {
    if (dirty) { const r = await save(JSON.stringify(draft)); if (!r?.ok) return report(r, ""); setDirty(false); }
    if (!publishAction) return;
    const r = await publishAction();
    report(r, labels.published.replace("{n}", String(r?.data?.versionNumber ?? "")));
  });

  const dir = editLocale === "ar" ? "rtl" : "ltr";
  const ph = (key: string) => placeholders[key];

  return (
    <div className="@container grid gap-4" data-testid="website-editor">
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-3 rounded-[20px] bg-paper p-3 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)]">
        <button type="button" onClick={doSave} disabled={pending} className={button("quiet", "rounded-full")}>{labels.saveDraft}</button>
        {publishAction && <button type="button" onClick={doPublish} disabled={pending} className={button("primary", "rounded-full")}>{labels.publish}</button>}
        {dirty && <span className="text-sm text-warn-ink">{labels.unsaved}</span>}
        {msg && <span role={msg.ok ? "status" : "alert"} className={cn("rounded-full px-3 py-1 text-sm", msg.ok ? "bg-good text-good-ink" : "bg-bad text-bad-ink")}>{msg.text}</span>}
        <div className="ms-auto flex gap-1" role="tablist" aria-label={labels.locales}>
          {draft.enabledLocales.map((l) => (
            <button key={l} type="button" role="tab" aria-selected={l === editLocale} onClick={() => setEditLocale(l)}
              className={cn("min-h-9 rounded-full px-3 text-sm", l === editLocale ? "bg-primary text-on-primary" : "bg-ground hover:bg-sky/50")}>{LOCALE_NAMES[l]}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-full bg-ground p-1 @min-[64rem]:hidden" role="tablist">
        {(["edit", "preview"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={cn("min-h-10 rounded-full text-sm font-medium", tab === k ? "bg-paper text-ink shadow-sm" : "text-muted")}>
            {k === "edit" ? labels.tabEdit : labels.tabPreview}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 @min-[64rem]:grid-cols-[26rem_minmax(0,1fr)]">
        <div className={cn("grid min-w-0 gap-3", tab === "preview" && "hidden @min-[64rem]:grid")}>
          <details className="rounded-[20px] bg-paper p-4 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)]">
            <summary className="cursor-pointer font-semibold">{labels.theme} · {labels.locales}</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 @min-[64rem]:grid-cols-1">
              <label className="grid gap-1 text-sm">{labels.theme}
                <select className={field} value={draft.theme.preset} onChange={(e) => update((d) => { d.theme.preset = e.target.value as typeof PRESETS[number]; return d; })}>
                  {PRESETS.map((p) => <option key={p}>{p}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm">{labels.font}
                <select className={field} value={draft.theme.font} onChange={(e) => update((d) => { d.theme.font = e.target.value as "sans" | "serif"; return d; })}>
                  <option>sans</option><option>serif</option>
                </select>
              </label>
              <fieldset className="text-sm">
                <legend className="mb-1">{labels.locales} (max {maxLocales})</legend>
                {(Object.keys(LOCALE_NAMES) as Locale[]).map((l) => (
                  <label key={l} className="me-3 inline-flex items-center gap-1">
                    <input type="checkbox" checked={draft.enabledLocales.includes(l)}
                      disabled={!draft.enabledLocales.includes(l) && draft.enabledLocales.length >= maxLocales}
                      onChange={(e) => update((d) => {
                        d.enabledLocales = e.target.checked ? [...d.enabledLocales, l] : d.enabledLocales.filter((x) => x !== l);
                        if (d.enabledLocales.length === 0) d.enabledLocales = [l];
                        if (!d.enabledLocales.includes(d.defaultLocale)) d.defaultLocale = d.enabledLocales[0]!;
                        if (!d.enabledLocales.includes(editLocale)) setEditLocale(d.defaultLocale);
                        return d;
                      })} />
                    {LOCALE_NAMES[l]}
                  </label>
                ))}
              </fieldset>
              <label className="grid gap-1 text-sm">{labels.defaultLocale}
                <select className={field} value={draft.defaultLocale} onChange={(e) => update((d) => { d.defaultLocale = e.target.value as Locale; return d; })}>
                  {draft.enabledLocales.map((l) => <option key={l} value={l}>{LOCALE_NAMES[l]}</option>)}
                </select>
              </label>
            </div>
          </details>

          {draft.sections.map((s, i) => {
            const open = s.id === openId;
            const guide = SECTION_GUIDE[s.type];
            const Icon = guide.icon;
            const h = help[s.type];
            return (
              <section key={s.id} id={`sec-${s.id}`} data-testid={`editor-section-${s.id}`}
                className={cn("scroll-mt-24 rounded-[20px] bg-paper shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)]", open && "ring-2 ring-primary")}>
                <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? undefined : s.id)}
                  className="flex w-full items-start gap-3 p-4 text-start">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", s.visible ? "bg-sky text-primary" : "bg-ground text-muted")}><Icon aria-hidden className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 font-semibold">
                      {text[`section.${s.type}`] ?? s.type}
                      {!s.visible && <EyeOff aria-label={labels.visible} className="size-4 text-muted" />}
                    </span>
                    <span className="mt-0.5 block text-sm text-muted">{h.desc}</span>
                  </span>
                  <ChevronDown aria-hidden className={cn("mt-2 size-5 shrink-0 text-muted transition-transform", open && "rotate-180")} />
                </button>

                {open && (
                  <div className="grid gap-3 border-t border-field p-4">
                    {h.managed && (
                      <p className="flex flex-wrap items-center gap-x-2 rounded-xl bg-sky/50 px-3 py-2 text-sm">
                        {h.managed.text}
                        {h.managed.href && <a href={h.managed.href} className="font-medium text-primary underline underline-offset-2">{labels.open}</a>}
                      </p>
                    )}
                    {TEXT_FIELDS[s.type].map((f) => {
                      const value = ((s as unknown as Record<string, Localized>)[f.key] ?? {})[editLocale] ?? "";
                      return (
                        <label key={f.key} className="grid gap-1 text-sm font-medium">{text[`field.${f.key}`] ?? f.key}
                          {f.multiline
                            ? <textarea className={area} dir={dir} rows={3} placeholder={ph(f.key)} value={value} onChange={(e) => setText(i, f.key, e.target.value)} />
                            : <input className={field} dir={dir} placeholder={ph(f.key)} value={value} onChange={(e) => setText(i, f.key, e.target.value)} />}
                        </label>
                      );
                    })}
                    {s.type === "hero" && (
                      <label className="grid gap-1 text-sm font-medium">{text["field.imageUrl"]}
                        <input className={field} dir="ltr" placeholder={ph("imageUrl")} value={s.imageUrl ?? ""} onChange={(e) => setSection(i, { ...s, imageUrl: e.target.value || undefined })} />
                      </label>
                    )}
                    {s.type === "contact" && (
                      <label className="grid gap-1 text-sm font-medium">{text["field.mapUrl"]}
                        <input className={field} dir="ltr" placeholder={ph("mapUrl")} value={s.mapUrl ?? ""} onChange={(e) => setSection(i, { ...s, mapUrl: e.target.value || undefined })} />
                      </label>
                    )}
                    {s.type === "faq" && (
                      <div className="grid gap-2">
                        {s.items.map((it, j) => (
                          <div key={j} className="grid gap-2 rounded-xl border border-field p-3">
                            <input className={field} dir={dir} placeholder={ph("question")} aria-label={text["field.question"]} value={it.q[editLocale] ?? ""} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, q: { ...it.q, [editLocale]: e.target.value } }; setSection(i, { ...s, items }); }} />
                            <textarea className={area} dir={dir} placeholder={ph("answer")} aria-label={text["field.answer"]} value={it.a[editLocale] ?? ""} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, a: { ...it.a, [editLocale]: e.target.value } }; setSection(i, { ...s, items }); }} />
                            <button type="button" className="justify-self-start text-sm text-bad-ink underline" onClick={() => setSection(i, { ...s, items: s.items.filter((_, k) => k !== j) })}>{labels.delete}</button>
                          </div>
                        ))}
                        <button type="button" className={button("quiet", "rounded-full justify-self-start")} onClick={() => setSection(i, { ...s, items: [...s.items, { q: {}, a: {} }] })}><Plus aria-hidden className="size-4" />{text["field.question"]}</button>
                      </div>
                    )}
                    {s.type === "testimonials" && (
                      <div className="grid gap-2">
                        {s.items.map((it, j) => (
                          <div key={j} className="grid gap-2 rounded-xl border border-field p-3">
                            <textarea className={area} dir={dir} placeholder={ph("quote")} aria-label={text["field.quote"]} value={it.quote[editLocale] ?? ""} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, quote: { ...it.quote, [editLocale]: e.target.value } }; setSection(i, { ...s, items }); }} />
                            <input className={field} placeholder={ph("author")} aria-label={text["field.author"]} value={it.author} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, author: e.target.value }; setSection(i, { ...s, items }); }} />
                            <button type="button" className="justify-self-start text-sm text-bad-ink underline" onClick={() => setSection(i, { ...s, items: s.items.filter((_, k) => k !== j) })}>{labels.delete}</button>
                          </div>
                        ))}
                        <button type="button" className={button("quiet", "rounded-full justify-self-start")} onClick={() => setSection(i, { ...s, items: [...s.items, { quote: {}, author: "" }] })}><Plus aria-hidden className="size-4" />{text["field.quote"]}</button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 border-t border-field pt-3">
                      <label className="me-auto inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                        <input type="checkbox" checked={s.visible} onChange={(e) => setSection(i, { ...s, visible: e.target.checked })} />
                        {s.visible ? <Eye aria-hidden className="size-4" /> : <EyeOff aria-hidden className="size-4" />}{labels.visible}
                      </label>
                      <button type="button" className={button("quiet", "size-10 rounded-full px-0")} onClick={() => move(i, -1)} disabled={i === 0} aria-label={labels.moveUp}><ArrowUp aria-hidden className="size-4" /></button>
                      <button type="button" className={button("quiet", "size-10 rounded-full px-0")} onClick={() => move(i, 1)} disabled={i === draft.sections.length - 1} aria-label={labels.moveDown}><ArrowDown aria-hidden className="size-4" /></button>
                      <button type="button" className={button("quiet", "size-10 rounded-full px-0 text-bad-ink")} onClick={() => update((d) => { d.sections.splice(i, 1); return d; })} aria-label={labels.delete}><Trash2 aria-hidden className="size-4" /></button>
                    </div>
                  </div>
                )}
              </section>
            );
          })}

          <div className="rounded-[20px] bg-paper p-4 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)]">
            <p className="mb-2 text-sm font-semibold">{labels.addSection}</p>
            <div className="flex flex-wrap gap-2">
              {TYPES.map((tp) => {
                const Icon = SECTION_GUIDE[tp].icon;
                return (
                  <button key={tp} type="button" className={button("quiet", "min-h-9 rounded-full px-3 text-sm")} title={help[tp].desc}
                    onClick={() => { const s = newSection(tp, draft.sections); update((d) => { d.sections.push(s); return d; }); pick(s.id); }}>
                    <Icon aria-hidden className="size-4" />{text[`section.${tp}`] ?? tp}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className={cn("min-w-0 @min-[64rem]:sticky @min-[64rem]:top-20", tab === "edit" && "hidden @min-[64rem]:block")}>
          <SitePreview site={{ ...site, snapshot: draftSnapshot(draft, templateKey) }} locale={editLocale} activeId={openId} onPick={pick}
            title={labels.previewTitle} hint={labels.clickToEdit} />
        </div>
      </div>
    </div>
  );
}
