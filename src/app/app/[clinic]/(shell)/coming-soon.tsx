import { Hourglass } from "lucide-react";

/** Page of a sidebar section that is not built yet: same look as the overview, one line of text. */
export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="text-ink">
      <h1 className="motion-safe:fy-enter mb-8 text-3xl leading-tight font-semibold tracking-tight">{title}</h1>
      <section className="motion-safe:fy-enter flex items-center gap-4 rounded-2xl border border-line bg-paper p-6" style={{ "--i": 1 } as React.CSSProperties}>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky text-primary">
          <Hourglass className="size-5" aria-hidden="true" />
        </span>
        <p className="text-muted">{text}</p>
      </section>
    </div>
  );
}
