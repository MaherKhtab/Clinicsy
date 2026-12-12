"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { button, field } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Kind = "reminder" | "confirmation";

/**
 * The workspace's "send a new notice" card: kind and the exact message text from the real appointment.
 * Sending is not on the backend yet, so the button stays disabled ("coming soon"), or explains why no notice applies.
 */
export function NotifyPreview({ kinds, texts, block, soon }: { kinds: Kind[]; texts: Record<Kind, string>; block: "transition" | "permission" | null; soon: string }) {
  const t = useTranslations("appt");
  const [kind, setKind] = useState<Kind>(kinds[0] ?? "reminder");
  const chosen = kinds.includes(kind) ? kind : "reminder";
  return (
    <div className="grid gap-3">
      <label className="grid gap-1.5">{t("detail.noticeKind")}
        <select value={chosen} disabled={Boolean(block)} onChange={(e) => setKind(e.target.value as Kind)} className={cn(field, "select-arrow disabled:opacity-60")}>
          {kinds.map((k) => <option key={k} value={k}>{t(`msg.${k}`)}</option>)}
        </select>
      </label>
      <div>
        <p className="text-sm text-muted">{t("detail.preview")}</p>
        <p className="mt-1 rounded-2xl bg-ground px-4 py-3">{texts[chosen]}</p>
      </div>
      <button type="button" disabled title={soon} className={button("primary", "gap-2 rounded-full disabled:opacity-60")}>
        {t("act.message")}<span className="rounded-full bg-warn px-2 py-0.5 text-xs font-medium text-warn-ink">{soon}</span>
      </button>
      {block && <p className="text-sm text-muted">{t(`detail.noticeBlock.${block}`)}</p>}
    </div>
  );
}
