"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState } from "react";
import { button, field } from "@/components/ui/button";
import { notify } from "@/components/ui/notices";
import { cn } from "@/lib/utils";
import { platformAction, type PlatformState } from "./actions";
import { sectionTypes, type Template } from "./contract";
import { TemplatePreview } from "./template-preview";

const HEX = /^#[0-9a-fA-F]{6}$/;
const channel = (hex: string, i: number) => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const lum = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

export function TemplateEditor({ template, allowed }: { template?: Template; allowed: boolean }) {
  const t = useTranslations("platform");
  const router = useRouter();
  const [state, action, pending] = useActionState(async (prev: PlatformState, form: FormData) => {
    const next = await platformAction(prev, form);
    // هنا وليس في effect: نجاح الأمر قد يزيل هذا المكوّن قبل أن يعمل أي effect.
    if (next.done) notify(t("templates.saved"));
    return next;
  }, { errors: {}, values: {}, attempt: 0 });
  const [name, setName] = useState(template?.name ?? "");
  const [colors, setColors] = useState({ primary: template?.primary ?? "#0077B6", background: template?.background ?? "#FFFFFF", ink: template?.ink ?? "#1D3557" });
  const [sections, setSections] = useState<Template["sections"]>(template?.sections ?? ["hero", "services", "booking", "contact"]);
  const [image, setImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const seen = useRef(0);

  useEffect(() => {
    if (state.attempt === seen.current) return;
    seen.current = state.attempt;
    if (!state.done) return form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    setImage(null);
    if (!template && state.id) router.push(`/owner/templates/${state.id}`);
  }, [state, template, router]);

  const valid = HEX.test(colors.ink) && HEX.test(colors.background);
  const [ink, bg] = valid ? [lum(colors.ink), lum(colors.background)] : [1, 1];
  const ratio = (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05);
  const safe = (k: keyof typeof colors, fallback: string) => (HEX.test(colors[k]) ? colors[k] : fallback);
  const move = (i: number, by: number) => setSections((list) => {
    const next = [...list];
    const [a, b] = [next[i], next[i + by]];
    // خارج حدود القائمة كان يُدخل undefined مكان قسم.
    if (a === undefined || b === undefined) return list;
    [next[i], next[i + by]] = [b, a];
    return next;
  });
  const pick = (file?: File) => {
    const ok = !file || (["image/png", "image/jpeg", "image/webp"].includes(file.type) && file.size <= 400 * 1024);
    setImageError(!ok);
    if (!file || !ok) return setImage(null);
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.readAsDataURL(file);
  };
  const error = (k: string) => state.errors[k] && <p id={`t-${k}-e`} className="text-sm text-bad-ink">{t(`errors.${state.errors[k]}`)}</p>;
  const icon = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-sky/50 hover:text-ink disabled:cursor-default disabled:opacity-30";
  const rest = sectionTypes.filter((s) => !sections.includes(s));

  return (
    <form ref={form} action={action} noValidate className="grid items-start gap-4 @min-[52rem]:grid-cols-[minmax(0,1fr)_22rem]">
      <input type="hidden" name="cmd" value="template_save" />
      {template && <input type="hidden" name="id" value={template.id} />}
      <input type="hidden" name="sections" value={sections.join(",")} />
      {image && <input type="hidden" name="image" value={image} />}
      <div className="grid min-w-0 gap-6 rounded-2xl bg-paper p-5 sm:p-6">
        {(state.block || Object.keys(state.errors).length > 0) && <p role="alert" className="rounded-xl bg-bad px-4 py-3 text-bad-ink">{t(state.block ? `block.${state.block}` : "errors.summary")}</p>}
        {template?.status === "published" && <p className="text-muted">{t("templates.live")}</p>}
        <div className="grid gap-1.5">
          <label htmlFor="t-name">{t("templates.name")}</label>
          <input id="t-name" name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-invalid={Boolean(state.errors.name)} aria-describedby={state.errors.name ? "t-name-e" : undefined} autoComplete="off" className={field} />
          {error("name")}
        </div>
        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="mb-3 font-medium">{t("templates.colors")}</legend>
          {(["primary", "background", "ink"] as const).map((k) => (
            <div key={k} className="grid content-start gap-1.5">
              <label htmlFor={`t-${k}`}>{t(`templates.${k}`)}</label>
              <span className="flex gap-1">
                <input type="color" aria-label={t(`templates.${k}`)} value={safe(k, "#000000")} onChange={(e) => setColors({ ...colors, [k]: e.target.value.toUpperCase() })} className="h-11 w-12 shrink-0 cursor-pointer rounded-xl border border-field bg-paper p-1" />
                <input id={`t-${k}`} name={k} dir="ltr" value={colors[k]} maxLength={7} onChange={(e) => setColors({ ...colors, [k]: e.target.value })} aria-invalid={Boolean(state.errors[k])} aria-describedby={state.errors[k] ? `t-${k}-e` : undefined} autoComplete="off" spellCheck={false} className={cn(field, "px-2 text-sm")} />
              </span>
              {error(k)}
            </div>
          ))}
        </fieldset>
        <div>
          <h2 className="font-medium">{t("templates.sections")}</h2>
          {error("sections")}
          <ol className="mt-2">
            {sections.map((s, i) => {
              const label = t(`section.${s}`);
              return (
                <li key={s} className="flex items-center gap-1 border-t border-line/50 first:border-0">
                  <span className="min-w-0 flex-1">{label}</span>
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("templates.up", { v: label })} className={icon}><ArrowUp aria-hidden className="size-5" /></button>
                  <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, 1)} aria-label={t("templates.down", { v: label })} className={icon}><ArrowDown aria-hidden className="size-5" /></button>
                  <button type="button" onClick={() => setSections(sections.filter((x) => x !== s))} aria-label={t("templates.remove", { v: label })} className={icon}><X aria-hidden className="size-5" /></button>
                </li>
              );
            })}
          </ol>
          {rest.length > 0 && (
            <select aria-label={t("templates.addSection")} value="" onChange={(e) => e.target.value && setSections([...sections, e.target.value as Template["sections"][number]])} className={cn(field, "select-arrow mt-2")}>
              <option value="">{t("templates.addSection")}</option>
              {rest.map((s) => <option key={s} value={s}>{t(`section.${s}`)}</option>)}
            </select>
          )}
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="t-image">{t("templates.image")}</label>
          <input id="t-image" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => pick(e.target.files?.[0])} aria-invalid={imageError} aria-describedby="t-image-h" className="w-full min-w-0 text-sm file:me-3 file:min-h-11 file:cursor-pointer file:rounded-xl file:border file:border-field file:bg-paper file:px-4 file:text-ink" />
          <p id="t-image-h" className={imageError ? "text-sm text-bad-ink" : "text-sm text-muted"}>{t(imageError ? "errors.image" : "templates.imageHint")}</p>
        </div>
        <button disabled={pending || !allowed || imageError} className={button("primary", "justify-self-start")}>{pending ? t("common.pending") : t("templates.saveDraft")}</button>
        {!allowed && <p className="text-sm text-muted">{t("block.permission")}</p>}
      </div>
      <section aria-label={t("templates.preview")} className="min-w-0 rounded-2xl bg-paper p-5 sm:p-6 @min-[52rem]:sticky @min-[52rem]:top-4">
        <TemplatePreview label={t("templates.previewOf", { name })} t={{ primary: safe("primary", "#0077B6"), background: safe("background", "#FFFFFF"), ink: safe("ink", "#1D3557"), sections, image: image ?? template?.image ?? null }} />
        <p role="status" className="mt-3">
          {t("templates.contrast", { v: valid ? `⁦${(Math.floor(ratio * 10) / 10).toFixed(1)}:1⁩` : "0" })}
          {ratio < 4.5 && <span className="block text-sm text-bad-ink">{t("templates.low")}</span>}
        </p>
      </section>
    </form>
  );
}
