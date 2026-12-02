import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { CreateForm } from "@/features/clinics/create-form";
import { getActor, getState } from "@/features/clinics/store";
import { createFormat } from "@/features/overview/format";

const prices: Record<string, number> = { starter: 4900, professional: 9900, multi_location: 19900 };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("clinics.new"))("title") };
}

export default async function Page() {
  const [state, actor, t, nav, locale] = await Promise.all([getState(), getActor(), getTranslations("clinics"), getTranslations("nav"), getLocale()]);
  const f = createFormat(locale, state.overview.source.timeZone);
  const allowed = actor.permissions.includes("clinics.create");
  return (
    <>
      <Breadcrumbs label={t("detail.crumbs")} parent={{ href: "/owner/clinics", text: nav("clinics.label") }} current={t("new.title")} />
      <h1 className="mt-1 text-3xl font-semibold">{t("new.title")}</h1>
      <p className="mt-1 max-w-[65ch] text-muted">{t(allowed ? "new.sub" : "noCreate")}</p>
      {allowed ? (
        <CreateForm plans={state.overview.plans.map((p) => ({ ...p, price: `${f.money(prices[p.id] ?? 0, "EUR")} ${t("interval.month")}` }))} />
      ) : (
        <Link href="/owner/clinics" className={button("quiet", "mt-5")}>{t("new.cancel")}</Link>
      )}
    </>
  );
}
