import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";

/** Shared look of the team, branches, services and finance pages (workspace style, server components). */

export const shell = "min-w-0 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6";
export const tab = (on: boolean) => cn("flex min-h-11 grow items-center justify-center gap-2 rounded-full px-4 whitespace-nowrap transition-colors sm:grow-0", on ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky/60 hover:text-ink active:bg-sky");
export const label = "grid min-w-0 content-start gap-1.5";
export const hint = "text-sm text-muted";

export type HeaderLink = { href: string; text: string; icon: LucideIcon };

/** Title, one line under it, the section's other pages and one main action. */
export function MgHeader({ title, lead, links = [], action, children }: { title: ReactNode; lead?: ReactNode; links?: HeaderLink[]; action?: HeaderLink; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {children}
        <h1 className="text-3xl font-semibold">{title}</h1>
        {lead && <p className="mt-1 max-w-[62ch] text-muted">{lead}</p>}
      </div>
      {(links.length > 0 || action) && (
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {links.map(({ href, text, icon: Icon }) => <Link key={href} href={href} className={button("quiet", "grow rounded-full")}><Icon aria-hidden className="size-5" strokeWidth={1.75} />{text}</Link>)}
          {action && <Link href={action.href} className={button("primary", "grow rounded-full")}><action.icon aria-hidden className="size-5" strokeWidth={1.75} />{action.text}</Link>}
        </div>
      )}
    </header>
  );
}

export function Panel({ id, title, children, className, aside }: { id: string; title: ReactNode; children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn(shell, className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="text-lg font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Links that switch a view, each with its count. */
export function Tabs({ label: aria, items }: { label: string; items: { href: string; text: string; n?: string; on: boolean }[] }) {
  return (
    <nav aria-label={aria} className="-mx-1 flex flex-wrap gap-1">
      {items.map((i) => (
        <Link key={i.href + i.text} scroll={false} href={i.href} aria-current={i.on ? "true" : undefined} className={tab(i.on)}>
          {i.text}{i.n !== undefined && <span className="tabular-nums">{i.n}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Figure tiles; onPage gives them their own card look when they sit on the page background, not inside a panel. */
export function Figures({ items, className, onPage }: { items: { label: string; value: string; tone?: string; hint?: string }[]; className?: string; onPage?: boolean }) {
  return (
    <dl className={cn("grid grid-cols-2 gap-3 @min-[36rem]:grid-cols-4", className)}>
      {items.map((x) => (
        <div key={x.label} className={cn("min-w-0 p-4", onPage ? "rounded-[20px] bg-paper shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)]" : "rounded-2xl bg-ground/60")}>
          <dt className="truncate text-sm text-muted">{x.label}</dt>
          <dd className={cn("mt-1 truncate text-2xl font-semibold tabular-nums", x.tone)}>{x.value}</dd>
          {x.hint && <dd className="mt-0.5 truncate text-sm text-muted">{x.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const parts = name.replace(/^(د\.|Dr\.?)\s*/i, "").trim().split(/\s+/).filter(Boolean);
  const text = parts.slice(0, 2).map((p) => [...p][0]!.toUpperCase()).join("");
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-sky font-semibold text-primary", size === "lg" ? "size-16 text-2xl" : "size-12 text-lg")}>{text}</span>;
}

export function Pill({ tone, children }: { tone: "good" | "warn" | "muted" | "info"; children: ReactNode }) {
  const look = { good: "bg-good text-good-ink", warn: "bg-warn text-warn-ink", muted: "bg-ground text-muted", info: "bg-sky text-primary" }[tone];
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap", look)}>{children}</span>;
}

export function Soon({ text }: { text: string }) {
  return <span className="rounded-full bg-warn px-2 py-0.5 text-xs font-medium text-warn-ink">{text}</span>;
}

export function Saved({ show, text }: { show: boolean; text: string }) {
  return show ? <p role="status" className="mb-4 rounded-2xl bg-good px-5 py-3 text-good-ink">{text}</p> : null;
}

/** Active / inactive switch with the line that says what it means. */
export function ActiveSwitch({ active, action, msgs, texts }: {
  active: boolean; action?: (prev: ActionState) => Promise<ActionState>; msgs: FormMessages;
  texts: { active: string; inactive: string; activate: string; deactivate: string; activeHint: string; inactiveHint: string };
}) {
  return (
    <div>
      <Pill tone={active ? "good" : "muted"}>{active ? texts.active : texts.inactive}</Pill>
      <p className="mt-2 text-sm text-muted">{active ? texts.activeHint : texts.inactiveHint}</p>
      {action && (
        <ActionForm action={action} messages={msgs} className="mt-3">
          <SubmitButton className={button("quiet", "w-full rounded-full")}>{active ? texts.deactivate : texts.activate}</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}

/** Ranked horizontal bars (one hue), value text in ink, as in the dashboard stats. */
export function Ranked({ rows, empty }: { rows: { key: string; name: string; value: number; text: string; sub?: string }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.key}>
          <p className="flex items-baseline justify-between gap-3">
            <bdi className="min-w-0 truncate">{r.name}</bdi>
            <span className="shrink-0 font-semibold tabular-nums">{r.text}</span>
          </p>
          <span aria-hidden className="mt-1 block h-2.5 rounded-full bg-ground">
            <span className="block h-full rounded-full bg-chart" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
          </span>
          {r.sub && <p className="mt-0.5 text-sm text-muted">{r.sub}</p>}
        </li>
      ))}
    </ul>
  );
}
