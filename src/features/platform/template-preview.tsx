import { cn } from "@/lib/utils";
import type { Template } from "./contract";

type Look = Pick<Template, "primary" | "background" | "ink" | "sections" | "image">;

/** معاينة حقيقية من بيانات القالب: ألوانه وأقسامه بترتيبها. */
export function TemplatePreview({ t, label, className }: { t: Look; label: string; className?: string }) {
  if (t.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={t.image} alt={label} className={cn("aspect-[4/3] w-full rounded-xl border border-line object-cover object-top", className)} />;
  }
  const bar = (w: string, o = 0.75, h = 4) => <span style={{ width: w, height: h, background: t.ink, opacity: o, borderRadius: 2, display: "block" }} />;
  const block = (w: string, h: number) => <span style={{ width: w, height: h, border: `1px solid ${t.primary}`, borderRadius: 3, display: "block" }} />;
  const shape: Record<Template["sections"][number], React.ReactNode> = {
    hero: <div className="flex items-center gap-3 py-2"><div className="grid flex-1 gap-1.5">{bar("80%", 1, 8)}{bar("55%")}<span style={{ background: t.primary, width: 44, height: 12, borderRadius: 3 }} /></div><span style={{ background: t.primary, opacity: 0.25, width: "34%", height: 48, borderRadius: 4 }} /></div>,
    about: <div className="grid gap-1.5">{bar("30%", 1, 5)}{bar("95%", 0.5)}{bar("85%", 0.5)}</div>,
    services: <div className="grid grid-cols-3 gap-2">{block("100%", 24)}{block("100%", 24)}{block("100%", 24)}</div>,
    doctors: <div className="flex gap-3">{[0, 1, 2].map((i) => <span key={i} style={{ background: t.primary, opacity: 0.35, width: 22, height: 22, borderRadius: 99 }} />)}</div>,
    hours: <div className="grid grid-cols-2 gap-x-6 gap-y-1">{[0, 1, 2, 3].map((i) => <span key={i}>{bar(i % 2 ? "40%" : "60%", 0.5, 3)}</span>)}</div>,
    booking: <div className="flex gap-1.5">{[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ flex: 1, height: 14, borderRadius: 3, background: i === 2 ? t.primary : "transparent", border: `1px solid ${t.primary}` }} />)}</div>,
    faq: <div className="grid gap-1.5">{bar("70%", 0.6)}{bar("60%", 0.6)}{bar("75%", 0.6)}</div>,
    testimonials: <div className="grid grid-cols-2 gap-2">{block("100%", 20)}{block("100%", 20)}</div>,
    contact: <div style={{ background: t.primary, height: 18, borderRadius: 3 }} />,
  };
  return (
    <div role="img" aria-label={label} className={cn("aspect-[4/3] w-full overflow-hidden rounded-xl border border-line p-4", className)} style={{ background: t.background }}>
      <div className="grid gap-3">{t.sections.map((s) => <div key={s}>{shape[s]}</div>)}</div>
    </div>
  );
}
