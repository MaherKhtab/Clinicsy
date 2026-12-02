import { cn } from "@/lib/utils";

const tones = {
  good: "bg-good text-good-ink",
  pending: "text-ink border border-field border-dashed",
  bad: "bg-bad text-bad-ink",
  off: "bg-ground text-muted",
};
export type Tone = keyof typeof tones;

export function Status({ tone, children }: { tone: Tone; children: string }) {
  return <span className={cn("inline-block rounded-md max-w-full px-2 py-0.5 text-sm @min-[52rem]:whitespace-nowrap", tones[tone])}>{children}</span>;
}

/** مفتاح الرسم: المصمت مدفوع، والمخطط لم يُدفع بعد. */
export function Swatch({ kind }: { kind: "solid" | "hatch" | "danger" | "off" }) {
  return <span aria-hidden className={cn("inline-block size-3.5 shrink-0 rounded-sm", fills[kind])} />;
}
export const fills = { solid: "bg-chart", hatch: "hatch", danger: "bg-danger", off: "bg-line" };
