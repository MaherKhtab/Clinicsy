import { useTranslations } from "next-intl";

const panels = ["@min-[52rem]:col-span-12 h-52", "@min-[52rem]:col-span-7 h-72", "@min-[52rem]:col-span-5 h-72", "@min-[52rem]:col-span-8 h-96", "@min-[52rem]:col-span-4 h-96"];

export default function Loading() {
  const t = useTranslations("shell");
  return (
    <div className="@container" role="status">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden className="animate-pulse">
        <div className="h-9 w-48 rounded-lg bg-sky" />
        <div className="mt-3 h-5 w-64 max-w-full rounded-md bg-sky/60" />
        <div className="mt-8 grid gap-4 @min-[52rem]:grid-cols-12">
          {panels.map((size) => <div key={size} className={`rounded-2xl bg-paper ${size}`} />)}
        </div>
      </div>
    </div>
  );
}
