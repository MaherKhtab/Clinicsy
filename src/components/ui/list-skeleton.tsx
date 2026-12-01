import { useTranslations } from "next-intl";

export function ListSkeleton() {
  const t = useTranslations("shell");
  return (
    <div role="status">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden className="animate-pulse">
        <div className="h-9 w-56 rounded-lg bg-sky" />
        <div className="mt-3 h-5 w-80 max-w-full rounded-md bg-sky/60" />
        <div className="mt-8 h-12 rounded-xl bg-paper" />
        <div className="mt-3 h-16 rounded-xl bg-paper" />
        <div className="mt-4 h-[36rem] rounded-2xl bg-paper" />
      </div>
    </div>
  );
}
