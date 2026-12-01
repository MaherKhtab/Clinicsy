import Link from "next/link";
import { useTranslations } from "next-intl";
import { button } from "@/components/ui/button";

export default function NotFound() {
  const t = useTranslations("appt.notFound");
  return (
    <div className="max-w-[60ch] rounded-[20px] bg-paper p-6">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 mb-5 text-muted">{t("body")}</p>
      <Link href="/workspace/appointments" className={button("primary", "rounded-full")}>{t("back")}</Link>
    </div>
  );
}
