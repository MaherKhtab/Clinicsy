import Link from "next/link";
import { useTranslations } from "next-intl";
import { button } from "@/components/ui/button";

export default function ClinicNotFound() {
  const t = useTranslations("clinics");
  return (
    <div className="max-w-[60ch] rounded-2xl bg-paper p-6">
      <h1 className="text-2xl font-semibold">{t("missing.title")}</h1>
      <p className="mt-2 mb-5 text-muted">{t("missing.body")}</p>
      <Link href="/owner/clinics" className={button("primary")}>{t("new.cancel")}</Link>
    </div>
  );
}
