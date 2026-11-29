import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";
import { LocaleSwitcher } from "@/components/locale-switcher";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t, locale } = await getI18n();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="mb-6 flex w-full max-w-md items-center justify-between">
        <Link href="/" className="text-xl font-bold text-teal-800">{t("app.name")}</Link>
        <LocaleSwitcher current={locale} />
      </div>
      <div className="card w-full max-w-md">{children}</div>
    </div>
  );
}
