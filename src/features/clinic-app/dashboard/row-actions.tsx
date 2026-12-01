"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useTransition } from "react";
import { button } from "@/components/ui/button";
import { changeStatus } from "../actions";
import { useNotify } from "../shell";

type Props = { id: string; version: number; clinicId: string; pending: boolean; name: string; ref_: string };

/** التأكيد من الجدول، وما يحتاج سبباً أو وقتاً جديداً من صفحة الموعد. */
export function RowActions({ id, version, clinicId, pending, name, ref_ }: Props) {
  const t = useTranslations("appt");
  const notify = useNotify();
  const [busy, start] = useTransition();
  const open = useRef<HTMLAnchorElement>(null);
  const confirm = () =>
    start(async () => {
      const error = await changeStatus({ clinicId, id, version, to: "confirmed" }).catch(() => "network");
      notify(error ? t(`errors.${error}` as "errors.stale") : t("act.done.confirmed"), error ? "bad" : "good");
      open.current?.focus({ preventScroll: true });
    });
  return (
    <div className="-my-1.5 flex flex-col items-end gap-1 @min-[36rem]:flex-row @min-[36rem]:items-center @min-[36rem]:justify-end">
      {pending && <button type="button" disabled={busy} onClick={confirm} aria-label={`${t("act.confirmShort")}: ${name}`} className={button("quiet", "rounded-full px-4 text-sm")}>{t("act.confirmShort")}</button>}
      <Link ref={open} href={`/workspace/appointments/${id}`} aria-label={t("open", { name, ref: ref_ })} className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-sky hover:text-ink">
        <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
      </Link>
    </div>
  );
}
