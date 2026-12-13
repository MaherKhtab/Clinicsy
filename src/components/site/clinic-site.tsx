import Link from "next/link";
import { pickLocale, THEME_PRESETS, type Locale, type Section } from "@/modules/website/sections";
import type { PublicSite } from "@/modules/website/service";
import { translate, INTL_LOCALE } from "@/lib/i18n/dictionaries";
import { formatMoney } from "@/lib/time";

/**
 * Renders a PUBLISHED snapshot. All content is plain text rendered through React (auto-escaped);
 * colours come from a fixed palette; links were validated to https/mailto/tel by the schema.
 */
/** In-app preview only: sections become clickable, links inert. Absent on the public site, whose markup stays unchanged. */
export type SiteInteractive = { activeSectionId?: string; onSectionClick?: (id: string) => void };

export function ClinicSite({ site, locale, basePath, preview, interactive }: { site: PublicSite; locale: Locale; basePath: string; preview?: boolean; interactive?: SiteInteractive }) {
  const snap = site.snapshot!;
  const cat = site.catalogue!;
  const theme = THEME_PRESETS[snap.theme.preset] ?? THEME_PRESETS.teal;
  const fb = snap.defaultLocale;
  const L = (v: Parameters<typeof pickLocale>[0]) => pickLocale(v, locale, fb);
  const t = (k: Parameters<typeof translate>[1]) => translate(locale, k);
  const intl = INTL_LOCALE[locale];
  const bookHref = `${basePath}/book?lang=${locale}`;
  const dayOrder = [1, 2, 3, 4, 5, 6, 0];

  const renderSection = (s: Section) => {
    switch (s.type) {
      case "hero":
        return (
          <section key={s.id} className="px-6 py-20 text-center" style={{ background: theme.accent }}>
            <h1 className="mx-auto max-w-3xl text-4xl font-bold" style={{ color: theme.primary }}>{L(s.title) || site.clinic.name}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg">{L(s.subtitle)}</p>
            {s.imageUrl && <img src={s.imageUrl} alt="" className="mx-auto mt-8 max-h-80 rounded-xl object-cover" referrerPolicy="no-referrer" />}
            <Link href={bookHref} className="mt-8 inline-block rounded-lg px-6 py-3 font-medium text-white" style={{ background: theme.primary }}>{L(s.ctaLabel) || t("public.book")}</Link>
          </section>
        );
      case "about":
        return <section key={s.id} className="mx-auto max-w-3xl px-6 py-12"><h2 className="mb-4 text-2xl font-semibold">{L(s.title)}</h2><p className="whitespace-pre-line">{L(s.body)}</p></section>;
      case "services":
        return (
          <section key={s.id} className="mx-auto max-w-5xl px-6 py-12">
            <h2 className="mb-2 text-2xl font-semibold">{L(s.title)}</h2><p className="mb-6 text-slate-600">{L(s.intro)}</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cat.services.map((svc) => (
                <div key={svc.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <h3 className="font-medium">{svc.name}</h3>
                  {svc.description && <p className="mt-1 text-sm text-slate-600">{svc.description}</p>}
                  <p className="mt-2 text-sm">{svc.durationMinutes} {t("public.minutes")}{svc.priceCents != null ? ` · ${formatMoney(svc.priceCents, site.clinic.currency, intl)}` : ""}</p>
                  <Link href={`${bookHref}&service=${svc.id}`} className="mt-3 inline-block text-sm font-medium" style={{ color: theme.primary }}>{t("public.book")} →</Link>
                </div>
              ))}
            </div>
          </section>
        );
      case "doctors":
        return (
          <section key={s.id} className="mx-auto max-w-5xl px-6 py-12">
            <h2 className="mb-2 text-2xl font-semibold">{L(s.title)}</h2><p className="mb-6 text-slate-600">{L(s.intro)}</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {cat.doctors.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  {d.photoUrl && <img src={d.photoUrl} alt="" className="mb-3 h-40 w-full rounded-lg object-cover" referrerPolicy="no-referrer" />}
                  <h3 className="font-medium">{d.title ? `${d.title} ` : ""}{d.displayName}</h3>
                  {d.specialty && <p className="text-sm text-slate-600">{d.specialty}</p>}
                  {d.bio && <p className="mt-2 text-sm">{d.bio}</p>}
                </div>
              ))}
            </div>
          </section>
        );
      case "hours":
        return (
          <section key={s.id} className="mx-auto max-w-3xl px-6 py-12">
            <h2 className="mb-4 text-2xl font-semibold">{L(s.title)}</h2>
            {cat.branches.map((b) => (
              <div key={b.id} className="mb-6">
                {cat.branches.length > 1 && <h3 className="mb-2 font-medium">{b.name}</h3>}
                <table className="w-full text-sm"><tbody>
                  {dayOrder.map((d) => {
                    const open = cat.branchHours.filter((h) => h.branchId === b.id && h.weekday === d && h.kind === "open");
                    return (
                      <tr key={d} className="border-b border-slate-100">
                        <td className="py-1">{t(`weekday.${d}` as Parameters<typeof translate>[1])}</td>
                        <td className="py-1 text-end" dir="ltr">{open.length ? open.map((h) => `${h.startTime}–${h.endTime}`).join(", ") : t("public.closed")}</td>
                      </tr>
                    );
                  })}
                </tbody></table>
              </div>
            ))}
          </section>
        );
      case "booking":
        return (
          <section key={s.id} className="px-6 py-14 text-center text-white" style={{ background: theme.primary }}>
            <h2 className="text-2xl font-semibold">{L(s.title)}</h2><p className="mt-2">{L(s.body)}</p>
            <Link href={bookHref} className="mt-6 inline-block rounded-lg bg-white px-6 py-3 font-medium" style={{ color: theme.primary }}>{L(s.ctaLabel) || t("public.book")}</Link>
          </section>
        );
      case "faq":
        return (
          <section key={s.id} className="mx-auto max-w-3xl px-6 py-12">
            <h2 className="mb-4 text-2xl font-semibold">{L(s.title)}</h2>
            {s.items.map((it, i) => <details key={i} className="mb-2 rounded-lg border border-slate-200 bg-white p-3"><summary className="cursor-pointer font-medium">{L(it.q)}</summary><p className="mt-2">{L(it.a)}</p></details>)}
          </section>
        );
      case "testimonials":
        return (
          <section key={s.id} className="mx-auto max-w-5xl px-6 py-12">
            <h2 className="mb-4 text-2xl font-semibold">{L(s.title)}</h2>
            <div className="grid gap-4 sm:grid-cols-2">{s.items.map((it, i) => <blockquote key={i} className="rounded-xl bg-white p-4 shadow-sm">“{L(it.quote)}”<footer className="mt-2 text-sm text-slate-500">— {it.author}</footer></blockquote>)}</div>
          </section>
        );
      case "contact":
        return (
          <section key={s.id} className="mx-auto max-w-3xl px-6 py-12">
            <h2 className="mb-4 text-2xl font-semibold">{L(s.title)}</h2><p className="mb-4">{L(s.body)}</p>
            {cat.branches.map((b) => <p key={b.id} className="text-sm">{b.name}{b.address ? ` · ${b.address}` : ""}{b.city ? `, ${b.city}` : ""}{b.phone ? <> · <a href={`tel:${b.phone.replace(/[^0-9+]/g, "")}`}>{b.phone}</a></> : null}</p>)}
            {site.clinic.contactEmail && <p className="text-sm"><a href={`mailto:${site.clinic.contactEmail}`}>{site.clinic.contactEmail}</a></p>}
            {s.mapUrl?.startsWith("https://") && <a className="mt-2 inline-block text-sm underline" href={s.mapUrl} target="_blank" rel="noreferrer noopener">{t("site.map")}</a>}
          </section>
        );
    }
  };

  const wrap = (s: Section) => {
    const active = s.id === interactive?.activeSectionId;
    return (
      <div key={s.id} data-section-id={s.id} data-active={active ? "true" : undefined}
        className="cursor-pointer scroll-mt-4 outline-offset-[-3px] hover:outline-2 hover:outline-dashed hover:outline-slate-400"
        style={active ? { outline: `3px solid ${theme.primary}` } : undefined}>
        {renderSection(s)}
      </div>
    );
  };
  // Capture phase: cancel every link, then report the clicked section.
  const onClickCapture = interactive ? (e: React.MouseEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    if (el.closest("a")) e.preventDefault();
    const id = el.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId;
    if (id) interactive.onSectionClick?.(id);
  } : undefined;

  return (
    <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className={snap.theme.font === "serif" ? "font-serif" : ""} style={{ color: theme.text }} onClickCapture={onClickCapture}>
      {preview && <div className="bg-amber-300 px-4 py-1 text-center text-sm">{t("site.preview")}</div>}
      <header className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        <strong className="text-lg" style={{ color: theme.primary }}>{site.clinic.name}</strong>
        <nav className="flex items-center gap-3 text-sm">
          {snap.enabledLocales.length > 1 && snap.enabledLocales.map((l) => (
            <Link key={l} href={`${basePath}?lang=${l}${preview ? "&preview=1" : ""}`} aria-current={l === locale ? "true" : undefined} className={l === locale ? "font-semibold underline" : ""}>{l.toUpperCase()}</Link>
          ))}
          <Link href={bookHref} className="rounded-md px-3 py-1.5 font-medium text-white" style={{ background: theme.primary }}>{t("public.book")}</Link>
        </nav>
      </header>
      <main>{snap.sections.filter((s) => s.visible).map(interactive ? wrap : renderSection)}</main>
      <footer className="px-6 py-8 text-center text-xs text-slate-500">© {site.clinic.name} · {t("public.poweredBy")}</footer>
    </div>
  );
}

export function resolveSiteLocale(requested: string | undefined, enabled: Locale[], fallback: Locale): Locale {
  return requested && (enabled as string[]).includes(requested) ? (requested as Locale) : fallback;
}
