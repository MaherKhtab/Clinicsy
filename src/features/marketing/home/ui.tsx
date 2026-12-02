import type { ReactNode } from "react";
import { button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Same content edges on every section. */
export const wrap = "mx-auto w-full max-w-6xl px-5";

/** Buttons step up on hover and press in on click. */
export const cta = (look: "primary" | "quiet" = "primary", extra?: string) =>
  button(look, cn("transition-[translate,scale,opacity,background-color] duration-150 hover:-translate-y-px active:translate-y-0 active:scale-[.98]", extra));

type Tone = "ground" | "paper" | "ink";

/**
 * One section = one screen (two for `tall`) on desktop, under the 4.5rem header.
 * On phones it takes the height of its content.
 */
export function Screen({ id, tone = "ground", tall, className, children }: { id: string; tone?: Tone; tall?: boolean; className?: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "flex scroll-mt-18 flex-col justify-center py-20 md:py-24 lg:py-14 lg:min-h-[calc(100svh-4.5rem)]",
        tall && "lg:min-h-[calc(200svh-9rem)]",
        tone === "paper" && "border-y border-line bg-paper",
        tone === "ink" && "bg-ink text-ground",
        className,
      )}
    >
      <div className={wrap}>{children}</div>
    </section>
  );
}

export function Heading({ id, title, lead, tone = "ground", className }: { id: string; title: string; lead?: string; tone?: Tone; className?: string }) {
  return (
    <div className={className}>
      <h2 id={`${id}-title`} className="max-w-[22ch] text-3xl leading-tight font-semibold tracking-tight text-balance md:text-5xl">{title}</h2>
      {lead && <p className={cn("mt-4 max-w-[56ch] text-lg leading-relaxed", tone === "ink" ? "text-ground/75" : "text-muted")}>{lead}</p>}
    </div>
  );
}

/** Small UI pieces drawn in HTML: a white panel inside a pale sky frame. */
export const panel = "rounded-2xl border border-line bg-paper text-ink";
export const Line = ({ w, className }: { w: string; className?: string }) => <span className={cn("block h-2 rounded-full bg-line", className)} style={{ width: w }} />;
