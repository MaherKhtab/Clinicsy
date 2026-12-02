import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { button } from "@/components/ui/button";
import { RiseTitle } from "@/components/ui/fernly";
import { hrefOf, navItems } from "@/features/clinic-app/nav";

type Props = { params: Promise<{ section: string; sub: string }> };

async function find(params: Props["params"]) {
  const { section, sub } = await params;
  const item = navItems.find((i) => i.id === section);
  if (!item || item.id === "dashboard" || !(item.subs as readonly string[]).includes(sub)) return null;
  const t = await getTranslations("app");
  return { id: item.id, parent: t(`nav.${item.id}`), title: t(`subs.${item.id}.${sub}` as "subs.dashboard.today"), pending: t("pending") };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(params);
  return found ? { title: `${found.title}, ${found.parent}` } : {};
}

export default async function Page({ params }: Props) {
  const found = await find(params);
  if (!found) notFound();
  return (
    <>
      <Link href={hrefOf(found.id)} className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{found.parent}</Link>
      <RiseTitle text={found.title} />
      <div className="mt-6 grid justify-items-center gap-5 rounded-[20px] border border-dashed border-field p-10 text-center text-muted">
        <p>{found.pending}</p>
        <Link href={hrefOf(found.id)} className={button("quiet", "rounded-full text-ink")}>{found.parent}</Link>
      </div>
    </>
  );
}
