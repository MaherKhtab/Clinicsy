import { useTranslations } from "next-intl";

export default function Loading() {
  const t = useTranslations("shell");
  return (
    <div className="@container" role="status">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden className="animate-pulse">
        <div className="h-11 w-72 max-w-full rounded-full bg-sky" />
        <div className="mt-3 h-5 w-64 max-w-full rounded-full bg-sky/60" />
        <div className="mt-6 grid grid-cols-2 gap-4 @min-[52rem]:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-36 rounded-[20px] bg-paper" />)}</div>
        <div className="mt-4 grid gap-4 @min-[60rem]:grid-cols-12">
          <div className="h-96 rounded-[20px] bg-paper @min-[60rem]:col-span-8" />
          <div className="h-80 rounded-[20px] bg-paper @min-[60rem]:col-span-4" />
        </div>
      </div>
    </div>
  );
}
