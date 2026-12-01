import { cn } from "@/lib/utils";

const looks = {
  primary: "bg-primary text-on-primary hover:opacity-90 active:opacity-80",
  quiet: "border border-field hover:bg-sky/50 active:bg-sky",
  danger: "bg-bad text-bad-ink border border-current hover:opacity-85 active:opacity-75",
};

export const button = (look: keyof typeof looks = "primary", extra?: string) =>
  cn(
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-center font-medium transition-[background-color,opacity] disabled:cursor-not-allowed disabled:opacity-50",
    looks[look],
    extra,
  );

export const field =
  "h-11 w-full min-w-0 rounded-xl border border-field bg-paper px-3 text-ink placeholder:text-muted focus-visible:-outline-offset-1 aria-invalid:border-danger";
