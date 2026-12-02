"use client";

import { useLinkStatus } from "next/link";
import { useTranslations } from "next-intl";

/** مؤشر يظهر داخل الرابط أثناء الانتقال. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  const t = useTranslations("shell");
  if (!pending) return null;
  return (
    <span role="status" className="absolute end-3 size-2 animate-pulse rounded-full bg-primary">
      <span className="sr-only">{t("loading")}</span>
    </span>
  );
}
