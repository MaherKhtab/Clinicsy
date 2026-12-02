"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState } from "react";
import { button, field } from "@/components/ui/button";
import { notify } from "@/components/ui/notices";
import { cn } from "@/lib/utils";
import { platformAction, type PlatformState } from "./actions";
import type { ReplyTemplate } from "./contract";

export function ReplyForm({ id, templates, allowed }: { id: string; templates: Pick<ReplyTemplate, "id" | "name" | "body">[]; allowed: boolean }) {
  const t = useTranslations("platform");
  const [state, action, pending] = useActionState(async (prev: PlatformState, form: FormData) => {
    const next = await platformAction(prev, form);
    // هنا وليس في effect: نجاح الأمر قد يزيل هذا المكوّن قبل أن يعمل أي effect.
    if (next.done) notify(t("support.sent"));
    return next;
  }, { errors: {}, values: {}, attempt: 0 });
  const [body, setBody] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const seen = useRef(0);
  useEffect(() => {
    if (state.attempt === seen.current) return;
    seen.current = state.attempt;
    if (!state.done) return box.current?.focus();
    setBody("");
  }, [state]);
  return (
    <form action={action} noValidate className="grid gap-4">
      <input type="hidden" name="cmd" value="ticket_reply" />
      <input type="hidden" name="id" value={id} />
      {state.block && <p role="alert" className="rounded-xl bg-bad px-4 py-3 text-bad-ink">{t(`block.${state.block}`)}</p>}
      {templates.length > 0 && (
        <div className="grid gap-1.5">
          <label htmlFor="insert">{t("support.insert")}</label>
          <select id="insert" value="" disabled={!allowed} onChange={(e) => { const x = templates.find((r) => r.id === e.target.value); if (x) { setBody((b) => (b.trim() ? `${b}\n\n${x.body}` : x.body)); box.current?.focus(); } }} className={cn(field, "select-arrow")}>
            <option value="">{t("support.choose")}</option>
            {templates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      )}
      <div className="grid gap-1.5">
        <label htmlFor="reply">{t("support.reply")}</label>
        <textarea ref={box} id="reply" name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={6} dir="auto" disabled={!allowed} aria-invalid={Boolean(state.errors.body)} aria-describedby={state.errors.body ? "reply-e reply-h" : "reply-h"} className={cn(field, "h-auto resize-y py-2")} />
        <p id="reply-h" className="text-sm text-muted">{t("support.replyHint")}</p>
        {state.errors.body && <p id="reply-e" className="text-sm text-bad-ink">{t(`errors.${state.errors.body}`)}</p>}
      </div>
      <button disabled={pending || !allowed} className={button("primary", "justify-self-start")}>{pending ? t("common.pending") : t("support.send")}</button>
      {!allowed && <p className="text-sm text-muted">{t("block.permission")}</p>}
    </form>
  );
}
