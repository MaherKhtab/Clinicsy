"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "@/lib/action";
import type { Locale, Localized, Section, SectionType, WebsiteDraft } from "@/modules/website/sections";

type Labels = Record<
  "saveDraft" | "publish" | "theme" | "font" | "locales" | "defaultLocale" | "visible" | "moveUp" | "moveDown" |
  "addSection" | "delete" | "draftSaved" | "published" | "unsaved" | "error" | "planLimit", string>;

const PRESETS = ["teal", "blue", "rose", "violet", "slate"] as const;
const TYPES: SectionType[] = ["hero", "about", "services", "doctors", "hours", "booking", "faq", "testimonials", "contact"];
const LOCALE_NAMES: Record<Locale, string> = { ar: "العربية", de: "Deutsch", en: "English" };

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
  initial, maxLocales, labels, text, save, publishAction,
}: {
  initial: WebsiteDraft;
  maxLocales: number;
  labels: Labels;
  /** translated field / section names: "field.<key>", "section.<type>" */
  text: Record<string, string>;
  save: (json: string) => Promise<ActionState>;
  publishAction?: () => Promise<ActionState>;
}) {
  const [draft, setDraft] = useState<WebsiteDraft>(initial);
  const [editLocale, setEditLocale] = useState<Locale>(initial.defaultLocale);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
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

  return (
    <div className="space-y-4" data-testid="website-editor">
      <div className="card sticky top-0 z-10 flex flex-wrap items-center gap-3">
        <button type="button" onClick={doSave} disabled={pending} className="btn-secondary">{labels.saveDraft}</button>
        {publishAction && <button type="button" onClick={doPublish} disabled={pending} className="btn-primary">{labels.publish}</button>}
        {dirty && <span className="text-sm text-amber-700">{labels.unsaved}</span>}
        {msg && <span role={msg.ok ? "status" : "alert"} className={msg.ok ? "alert-success" : "alert-error"}>{msg.text}</span>}
        <div className="ms-auto flex gap-1" role="tablist">
          {draft.enabledLocales.map((l) => (
            <button key={l} type="button" role="tab" aria-selected={l === editLocale} onClick={() => setEditLocale(l)}
              className={`rounded px-2 py-1 text-sm ${l === editLocale ? "bg-slate-800 text-white" : "bg-slate-100"}`}>{LOCALE_NAMES[l]}</button>
          ))}
        </div>
      </div>

      <div className="card grid gap-4 md:grid-cols-4">
        <label className="block text-sm">{labels.theme}
          <select className="input mt-1" value={draft.theme.preset} onChange={(e) => update((d) => { d.theme.preset = e.target.value as typeof PRESETS[number]; return d; })}>
            {PRESETS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label className="block text-sm">{labels.font}
          <select className="input mt-1" value={draft.theme.font} onChange={(e) => update((d) => { d.theme.font = e.target.value as "sans" | "serif"; return d; })}>
            <option>sans</option><option>serif</option>
          </select>
        </label>
        <fieldset className="text-sm">
          <legend>{labels.locales} (max {maxLocales})</legend>
          {(Object.keys(LOCALE_NAMES) as Locale[]).map((l) => (
            <label key={l} className="me-3 inline-flex items-center gap-1">
              <input type="checkbox" checked={draft.enabledLocales.includes(l)}
                disabled={!draft.enabledLocales.includes(l) && draft.enabledLocales.length >= maxLocales}
                onChange={(e) => update((d) => {
                  d.enabledLocales = e.target.checked ? [...d.enabledLocales, l] : d.enabledLocales.filter((x) => x !== l);
                  if (d.enabledLocales.length === 0) d.enabledLocales = [l];
                  if (!d.enabledLocales.includes(d.defaultLocale)) d.defaultLocale = d.enabledLocales[0]!;
                  return d;
                })} />
              {LOCALE_NAMES[l]}
            </label>
          ))}
        </fieldset>
        <label className="block text-sm">{labels.defaultLocale}
          <select className="input mt-1" value={draft.defaultLocale} onChange={(e) => update((d) => { d.defaultLocale = e.target.value as Locale; return d; })}>
            {draft.enabledLocales.map((l) => <option key={l} value={l}>{LOCALE_NAMES[l]}</option>)}
          </select>
        </label>
      </div>

      {draft.sections.map((s, i) => (
        <section key={s.id} className={`card ${s.visible ? "" : "opacity-60"}`} dir={editLocale === "ar" ? "rtl" : "ltr"}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <strong className="me-auto">{text[`section.${s.type}`] ?? s.type} <span className="text-xs text-slate-500">#{s.id}</span></strong>
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={s.visible} onChange={(e) => setSection(i, { ...s, visible: e.target.checked })} /> {labels.visible}</label>
            <button type="button" className="btn-secondary" onClick={() => move(i, -1)} aria-label={labels.moveUp}>↑</button>
            <button type="button" className="btn-secondary" onClick={() => move(i, 1)} aria-label={labels.moveDown}>↓</button>
            <button type="button" className="btn-danger" onClick={() => update((d) => { d.sections.splice(i, 1); return d; })}>{labels.delete}</button>
          </div>
          <div className="space-y-2">
            {TEXT_FIELDS[s.type].map((f) => {
              const value = ((s as unknown as Record<string, Localized>)[f.key] ?? {})[editLocale] ?? "";
              return (
                <label key={f.key} className="block text-sm">{text[`field.${f.key}`] ?? f.key}
                  {f.multiline
                    ? <textarea className="input mt-1" rows={3} value={value} onChange={(e) => setText(i, f.key, e.target.value)} />
                    : <input className="input mt-1" value={value} onChange={(e) => setText(i, f.key, e.target.value)} />}
                </label>
              );
            })}
            {s.type === "hero" && (
              <label className="block text-sm">{text["field.imageUrl"]}
                <input className="input mt-1" dir="ltr" value={s.imageUrl ?? ""} onChange={(e) => setSection(i, { ...s, imageUrl: e.target.value || undefined })} />
              </label>
            )}
            {s.type === "contact" && (
              <label className="block text-sm">{text["field.mapUrl"]}
                <input className="input mt-1" dir="ltr" value={s.mapUrl ?? ""} onChange={(e) => setSection(i, { ...s, mapUrl: e.target.value || undefined })} />
              </label>
            )}
            {s.type === "faq" && (
              <div className="space-y-2">
                {s.items.map((it, j) => (
                  <div key={j} className="grid gap-1 rounded border border-slate-200 p-2">
                    <input className="input" placeholder={text["field.question"]} value={it.q[editLocale] ?? ""} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, q: { ...it.q, [editLocale]: e.target.value } }; setSection(i, { ...s, items }); }} />
                    <textarea className="input" placeholder={text["field.answer"]} value={it.a[editLocale] ?? ""} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, a: { ...it.a, [editLocale]: e.target.value } }; setSection(i, { ...s, items }); }} />
                    <button type="button" className="btn-link justify-self-start" onClick={() => setSection(i, { ...s, items: s.items.filter((_, k) => k !== j) })}>{labels.delete}</button>
                  </div>
                ))}
                <button type="button" className="btn-secondary" onClick={() => setSection(i, { ...s, items: [...s.items, { q: {}, a: {} }] })}>+</button>
              </div>
            )}
            {s.type === "testimonials" && (
              <div className="space-y-2">
                {s.items.map((it, j) => (
                  <div key={j} className="grid gap-1 rounded border border-slate-200 p-2">
                    <textarea className="input" value={it.quote[editLocale] ?? ""} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, quote: { ...it.quote, [editLocale]: e.target.value } }; setSection(i, { ...s, items }); }} />
                    <input className="input" placeholder={text["field.author"]} value={it.author} onChange={(e) => { const items = [...s.items]; items[j] = { ...it, author: e.target.value }; setSection(i, { ...s, items }); }} />
                    <button type="button" className="btn-link justify-self-start" onClick={() => setSection(i, { ...s, items: s.items.filter((_, k) => k !== j) })}>{labels.delete}</button>
                  </div>
                ))}
                <button type="button" className="btn-secondary" onClick={() => setSection(i, { ...s, items: [...s.items, { quote: {}, author: "" }] })}>+</button>
              </div>
            )}
          </div>
        </section>
      ))}

      <div className="card flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{labels.addSection}:</span>
        {TYPES.map((tp) => (
          <button key={tp} type="button" className="btn-secondary" onClick={() => update((d) => { d.sections.push(newSection(tp, d.sections)); return d; })}>{text[`section.${tp}`] ?? tp}</button>
        ))}
      </div>
    </div>
  );
}
