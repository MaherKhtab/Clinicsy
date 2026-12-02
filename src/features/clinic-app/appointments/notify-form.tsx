"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { button, field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { sendNotice } from "../actions";
import { useNotify } from "../shell";

type Kind = "reminder" | "confirmation";

/** النص يُعرض قبل الإرسال كما سيصل، والمنع يظهر سببه بدل أن يختفي الزر. */
export function NotifyForm({ clinicId, id, version, kinds, texts, block }: { clinicId: string; id: string; version: number; kinds: Kind[]; texts: Record<Kind, string>; block: string | null }) {
  const t = useTranslations("appt");
  const notify = useNotify();
  const [busy, start] = useTransition();
  const [kind, setKind] = useState<Kind>("reminder");
  const [error, setError] = useState("");
  const chosen = kinds.includes(kind) ? kind : "reminder";
  const send = () =>
    start(async () => {
      const result = await sendNotice({ clinicId, id, version, kind: chosen }).catch(() => "network");
      setError(result ?? "");
      if (!result) notify(t("act.done.message"));
    });
  return (
    <div className="grid gap-3">
      <label className="grid gap-1.5">{t("detail.noticeKind")}
        <select value={chosen} disabled={Boolean(block)} onChange={(e) => setKind(e.target.value as Kind)} className={cn(field, "select-arrow disabled:opacity-60")}>{kinds.map((k) => <option key={k} value={k}>{t(`msg.${k}`)}</option>)}</select>
      </label>
      <div>
        <p className="text-sm text-muted">{t("detail.preview")}</p>
        <p className="mt-1 rounded-2xl bg-ground px-4 py-3">{texts[chosen]}</p>
      </div>
      {error && <p role="alert" className="rounded-2xl bg-bad px-4 py-3 text-bad-ink">{t(`errors.${error}` as "errors.limit")}</p>}
      <button type="button" disabled={busy || Boolean(block)} aria-describedby={block ? "notice-block" : undefined} onClick={send} className={button("primary", "rounded-full")}>{t(busy ? "act.pending" : "act.message")}</button>
      {block && <p id="notice-block" className="text-sm text-muted">{t(`detail.noticeBlock.${block}` as "detail.noticeBlock.limit")}</p>}
    </div>
  );
}
