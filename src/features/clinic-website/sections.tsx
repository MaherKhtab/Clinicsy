import { Check, Eye } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { THEME_PRESETS, pickLocale, type Locale, type Section, type ThemePreset, type WebsiteDraft } from "@/modules/website/sections";
import { TEMPLATES } from "@/modules/website/templates";
import { Panel, SoonPill } from "./ui";

/** Server-rendered bodies of the website sections that run on the real backend. */
type T = (key: string, vars?: Record<string, string | number>) => string;
type Act = (prev: ActionState, fd: FormData) => Promise<ActionState>;
const LOCALE_NAMES: Record<Locale, string> = { ar: "العربية", de: "Deutsch", en: "English" };
const PRESETS = Object.keys(THEME_PRESETS) as ThemePreset[];

const LinkButton = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className={button("quiet", "rounded-full")}>{children}</Link>;
const Empty = ({ text }: { text: string }) => <p className="rounded-2xl bg-ground px-5 py-4 text-muted">{text}</p>;
const Swatches = ({ preset }: { preset: ThemePreset }) => (
  <span aria-hidden className="flex gap-1">{Object.values(THEME_PRESETS[preset]).map((c) => <span key={c} className="size-5 rounded-full border border-line" style={{ background: c }} />)}</span>
);

export function ThemesSection({ t, locale, current, apply, msgs, previewHref }: { t: T; locale: Locale; current: string; apply: Act; msgs: FormMessages; previewHref: (key: string) => string }) {
  return (
    <div className="grid gap-4">
      <p className="text-muted">{t("site.themes.warn")}</p>
      <ul className="grid gap-4 @min-[44rem]:grid-cols-3">
        {TEMPLATES.map((tpl) => (
          <li key={tpl.key} className={cn("flex flex-col gap-4 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)]", tpl.key === current && "ring-2 ring-primary")}>
            <div className="h-24 rounded-2xl" style={{ background: `linear-gradient(135deg, ${THEME_PRESETS[tpl.theme.preset].primary}, ${THEME_PRESETS[tpl.theme.preset].accent})` }} />
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{tpl.name[locale]}</h2>
              {tpl.key === current && <span className="inline-flex items-center gap-1 text-sm text-primary"><Check aria-hidden className="size-4" />{t("site.themes.current")}</span>}
            </div>
            <div className="flex items-center gap-3 text-sm text-muted"><Swatches preset={tpl.theme.preset} />{t(`site.palette.${tpl.theme.preset}`)} · {t(`site.font.${tpl.theme.font}`)}</div>
            <div className="mt-auto grid gap-2">
              <Link href={previewHref(tpl.key)} className={button("quiet", "w-full rounded-full")} data-testid={`preview-${tpl.key}`}><Eye aria-hidden className="size-4" />{t("site.themes.preview")}</Link>
              <ActionForm action={apply} messages={msgs} confirm={t("site.themes.warn")} className="">
                <input type="hidden" name="templateKey" value={tpl.key} />
                <SubmitButton className={button(tpl.key === current ? "quiet" : "primary", "w-full rounded-full")}>{t("site.themes.use")}</SubmitButton>
              </ActionForm>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ColorsSection({ t, draft, save, msgs }: { t: T; draft: WebsiteDraft; save: Act; msgs: FormMessages }) {
  return (
    <div className="grid gap-4">
      <Panel>
        <ActionForm action={save} messages={msgs} className="grid gap-6">
          <fieldset>
            <legend className="mb-3 font-semibold">{t("site.colors.palette")}</legend>
            <div className="grid gap-2 @min-[40rem]:grid-cols-5">
              {PRESETS.map((p) => (
                <label key={p} className="cursor-pointer">
                  <input type="radio" name="preset" value={p} defaultChecked={draft.theme.preset === p} className="peer sr-only" />
                  <span className="flex items-center gap-3 rounded-2xl border border-field px-4 py-3 transition-colors peer-checked:border-primary peer-checked:bg-sky/50 peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary hover:bg-sky/30 @min-[40rem]:flex-col @min-[40rem]:items-start">
                    <Swatches preset={p} />{t(`site.palette.${p}`)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-3 font-semibold">{t("site.colors.font")}</legend>
            <div className="flex flex-wrap gap-2">
              {(["sans", "serif"] as const).map((f) => (
                <label key={f} className="cursor-pointer">
                  <input type="radio" name="font" value={f} defaultChecked={draft.theme.font === f} className="peer sr-only" />
                  <span className={cn("inline-flex min-h-11 items-center rounded-full border border-field px-5 transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary", f === "serif" && "font-serif")}>{t(`site.font.${f}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton className={button("primary", "rounded-full")}>{t("site.colors.save")}</SubmitButton>
            <span className="text-sm text-muted">{t("site.draftNote")}</span>
          </div>
        </ActionForm>
      </Panel>
      <Panel title={t("site.colors.custom")} aside={<SoonPill text={t("site.soon")} />}>
        <fieldset disabled className="flex flex-wrap gap-3 opacity-60">
          {["#0f766e", "#ccfbf1", "#0f172a"].map((c) => <input key={c} type="color" defaultValue={c} aria-label={t("site.colors.custom")} className="h-11 w-16 cursor-not-allowed rounded-xl border border-field" />)}
        </fieldset>
      </Panel>
    </div>
  );
}

export function CustomSection({ t, draft, editorHref }: { t: T; draft: WebsiteDraft; editorHref: string }) {
  return (
    <div className="grid gap-4">
      <Panel aside={<LinkButton href={editorHref}>{t("site.goEditor")}</LinkButton>}>
        {draft.sections.length === 0 ? <Empty text={t("site.custom.empty")} /> : (
          <ol className="grid gap-2">
            {draft.sections.map((s, i) => (
              <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-ground px-4 py-3">
                <span className="grid size-8 place-items-center rounded-full bg-paper text-sm tabular-nums">{i + 1}</span>
                <span className="flex-1 font-medium">{t(`web.section.${s.type}`)}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", s.visible ? "bg-good text-good-ink" : "bg-line text-muted")}>{t(s.visible ? "site.custom.shown" : "site.custom.hidden")}</span>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <Panel title={t("site.custom.builder")} aside={<SoonPill text={t("site.soon")} />}><p className="text-muted">{t("site.soonNote")}</p></Panel>
    </div>
  );
}

export function InfoSection({ t, clinic, languages, branches, settingsHref, branchesHref }: {
  t: T; clinic: { name: string; contactEmail: string | null; contactPhone: string | null; timezone: string }; languages: Locale[];
  branches: { id: string; name: string; address: string | null; city: string | null; phone: string | null }[]; settingsHref?: string; branchesHref?: string;
}) {
  const none = t("site.none");
  const facts: [string, ReactNode][] = [
    [t("site.info.name"), <bdi key="n">{clinic.name}</bdi>],
    [t("site.info.email"), <bdi key="e" dir="ltr" className="block rtl:text-end">{clinic.contactEmail ?? none}</bdi>],
    [t("site.info.phone"), <bdi key="p" dir="ltr" className="block tabular-nums rtl:text-end">{clinic.contactPhone ?? none}</bdi>],
    [t("site.info.timezone"), <bdi key="z" dir="ltr" className="block rtl:text-end">{clinic.timezone}</bdi>],
    [t("site.info.languages"), languages.map((l) => LOCALE_NAMES[l]).join(" · ")],
  ];
  return (
    <div className="grid gap-4">
      <Panel aside={settingsHref && <LinkButton href={settingsHref}>{t("site.goSettings")}</LinkButton>}>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">{facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
      </Panel>
      <Panel title={t("site.info.branches")} aside={branchesHref && <LinkButton href={branchesHref}>{t("site.goBranches")}</LinkButton>}>
        <ul className="grid gap-3 @min-[40rem]:grid-cols-2">
          {branches.map((b) => (
            <li key={b.id} className="rounded-2xl bg-ground px-4 py-3">
              <p className="font-medium"><bdi>{b.name}</bdi></p>
              <p className="text-sm text-muted">{[b.address, b.city].filter(Boolean).join("، ") || none}</p>
              {b.phone && <p dir="ltr" className="text-sm text-muted tabular-nums rtl:text-end">{b.phone}</p>}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

export function ServicesSection({ t, services, money, manageHref }: {
  t: T; services: { id: string; name: string; description: string | null; durationMinutes: number; priceCents: number | null; isPublic: boolean; isActive: boolean }[];
  money: (cents: number) => string; manageHref?: string;
}) {
  return (
    <Panel aside={manageHref && <LinkButton href={manageHref}>{t("site.goServices")}</LinkButton>}>
      {services.length === 0 ? <Empty text={t("site.services.empty")} /> : (
        <ul className="grid gap-2">
          {services.map((s) => {
            const [look, label] = !s.isActive ? ["bg-line text-muted", "site.services.inactive"] : s.isPublic ? ["bg-good text-good-ink", "site.services.public"] : ["bg-warn text-warn-ink", "site.services.private"];
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-ground px-4 py-3">
                <span className="min-w-0 flex-1"><bdi className="font-medium">{s.name}</bdi>{s.description && <span className="block text-sm text-muted">{s.description}</span>}</span>
                <span className="text-sm text-muted tabular-nums">{t("site.minutes", { n: s.durationMinutes })}{s.priceCents != null && ` · ${money(s.priceCents)}`}</span>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", look)}>{t(label)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export function DoctorsSection({ t, doctors, manageHref }: {
  t: T; doctors: { id: string; displayName: string; title: string | null; specialty: string | null; isActive: boolean }[]; manageHref?: string;
}) {
  const groups = new Map<string, typeof doctors>();
  for (const d of doctors) {
    const key = d.specialty?.trim() || "";
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
  return (
    <Panel aside={manageHref && <LinkButton href={manageHref}>{t("site.goDoctors")}</LinkButton>}>
      {doctors.length === 0 ? <Empty text={t("site.doctors.empty")} /> : (
        <div className="grid gap-5">
          {keys.map((k) => (
            <section key={k || "-"}>
              <h3 className="mb-2 font-semibold">{k ? <bdi>{k}</bdi> : t("site.doctors.noSpecialty")} <span className="text-sm font-normal text-muted">· {groups.get(k)!.length}</span></h3>
              <ul className="grid gap-2 @min-[40rem]:grid-cols-2">
                {groups.get(k)!.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 rounded-2xl bg-ground px-4 py-3">
                    <span aria-hidden className="grid size-10 place-items-center rounded-full bg-sky font-semibold text-primary">{d.displayName.replace(/^(Dr\.|Prof\.|د\.)\s*/i, "").charAt(0)}</span>
                    <span className="min-w-0 flex-1"><bdi className="font-medium">{d.displayName}</bdi>{d.title && <span className="block text-sm text-muted">{d.title}</span>}</span>
                    {!d.isActive && <span className="rounded-full bg-line px-2.5 py-0.5 text-xs text-muted">{t("site.doctors.inactive")}</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Panel>
  );
}

/** Testimonials or FAQs: the entries of that section in the draft, in the site's default language. */
export function ItemsSection({ t, draft, type, editorHref }: { t: T; draft: WebsiteDraft; type: "testimonials" | "faq"; editorHref: string }) {
  const locale = draft.defaultLocale;
  const section = draft.sections.find((s): s is Extract<Section, { type: typeof type }> => s.type === type);
  const items = section
    ? section.type === "faq"
      ? section.items.map((i) => ({ head: pickLocale(i.q, locale, locale), body: pickLocale(i.a, locale, locale) }))
      : section.items.map((i) => ({ head: pickLocale(i.quote, locale, locale), body: i.author }))
    : [];
  return (
    <Panel aside={<LinkButton href={editorHref}>{t("site.goEditor")}</LinkButton>}>
      {!section ? <Empty text={t("site.items.notInDraft")} /> : items.length === 0 ? <Empty text={t("site.items.empty")} /> : (
        <>
          <p className="mb-3 text-sm text-muted">{t("site.items.count", { n: items.length, lang: LOCALE_NAMES[locale] })}</p>
          <ul className="grid gap-2">
            {items.map((i, n) => (
              <li key={n} className="rounded-2xl bg-ground px-4 py-3">
                {type === "faq" ? <><p className="font-medium">{i.head}</p><p className="mt-1 text-muted">{i.body}</p></>
                  : <><p className="italic">“{i.head}”</p><p className="mt-1 text-sm text-muted">— <bdi>{i.body}</bdi></p></>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}


