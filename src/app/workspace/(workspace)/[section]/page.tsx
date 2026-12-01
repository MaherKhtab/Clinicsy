import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { RiseTitle } from "@/components/ui/fernly";
import { navItems, subHref } from "@/features/clinic-app/nav";

// مؤقت: عندما يُبنى قسم يُنشأ له مجلده الخاص، ويتقدم تلقائياً على هذا المسار.
type Props = { params: Promise<{ section: string }> };
const find = async (params: Props["params"]) => {
  const { section } = await params;
  return navItems.find((i) => i.id === section);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await find(params);
  return item ? { title: (await getTranslations("app.nav"))(item.id) } : {};
}

export default async function Page({ params }: Props) {
  const item = await find(params);
  if (!item) notFound();
  const t = await getTranslations("app");
  return (
    <>
      <RiseTitle text={t(`nav.${item.id}`)} />
      <p className="text-muted">{t("pending")}</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {item.subs.map((sub) => (
          <li key={sub}>
            <Link href={subHref(item.id, sub)} className="group flex min-h-24 items-center justify-between gap-4 rounded-[20px] bg-paper p-5 text-lg transition-[translate,background-color] hover:-translate-y-0.5 hover:bg-sky/50 active:translate-y-0">
              {t(`subs.${item.id}.${sub}` as "subs.dashboard.today")}
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted rtl:-scale-x-100" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
