"use client";

import { CircleCheck, CircleX } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { confirmAction, unsubscribeAction } from "@/app/(marketing)/resources/blog/actions";
import { cta } from "../home/ui";

type Texts = { title: string; text: string; button: string; okTitle: string; okText: string; failTitle: string; failText: string; link: { href: string; label: string } };

/**
 * Confirm or unsubscribe, done by a button press rather than by opening the link, so email
 * scanners that open links can't subscribe or unsubscribe anyone.
 */
export function TokenStep({ kind, token, id, sig, texts }: { kind: "confirm" | "unsubscribe"; token?: string; id?: string; sig?: string; texts: Texts }) {
  const [result, setResult] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    const res = kind === "confirm" ? await confirmAction(token ?? "") : await unsubscribeAction(id ?? "", sig ?? "");
    setResult(res.ok);
  });

  if (result !== null) {
    const Icon = result ? CircleCheck : CircleX;
    return (
      <div role="status">
        <Icon className={result ? "size-12 text-primary" : "size-12 text-warn-ink"} aria-hidden="true" />
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">{result ? texts.okTitle : texts.failTitle}</h1>
        <p className="mt-3 text-lg leading-relaxed text-muted">{result ? texts.okText : texts.failText}</p>
        <Link href={texts.link.href} className={cta("quiet", "mt-8 px-6")}>{texts.link.label}</Link>
      </div>
    );
  }
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">{texts.title}</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted">{texts.text}</p>
      <button type="button" onClick={run} disabled={pending} className={cta("primary", "mt-8 px-7")}>{texts.button}</button>
    </div>
  );
}
