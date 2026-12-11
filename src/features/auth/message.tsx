import { CheckCircle2, CircleAlert } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { cta } from "@/features/marketing/home/ui";

/** A result in place of a form: e-mail confirmed, or a link that no longer works. */
export function AuthMessage({ tone, title, text, link }: { tone: "good" | "bad"; title: string; text: string; link: { href: string; label: string } }) {
  const Icon = tone === "good" ? CheckCircle2 : CircleAlert;
  return (
    <div role={tone === "bad" ? "alert" : "status"}>
      <Icon className={cn("size-12", tone === "good" ? "text-primary" : "text-bad-ink")} aria-hidden="true" />
      <h1 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-balance md:text-4xl">{title}</h1>
      <p className="mt-3 leading-relaxed text-muted">{text}</p>
      <Link href={link.href} className={cta(tone === "good" ? "primary" : "quiet", "mt-8 min-h-12 w-full sm:w-auto")}>{link.label}</Link>
    </div>
  );
}
