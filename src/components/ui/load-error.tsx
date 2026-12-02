"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { button } from "./button";

export function LoadError({ area, reset }: { area: "overview" | "clinics" | "billing" | "app" | "platform"; reset: () => void }) {
  const t = useTranslations(`${area}.error`);
  const router = useRouter();
  const [pending, start] = useTransition();
  const retry = () =>
    start(() => {
      router.refresh();
      reset();
    });
  return (
    <div role="alert" className="max-w-[60ch] rounded-2xl bg-paper p-6">
      <h1 className="text-2xl font-semibold text-balance">{t("title")}</h1>
      <p className="mt-2 mb-5 text-muted">{t("body")}</p>
      <button type="button" onClick={retry} disabled={pending} className={button("primary")}>{t("retry")}</button>
    </div>
  );
}
