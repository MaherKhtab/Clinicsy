import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { RiseTitle } from "@/components/ui/fernly";
import { Status } from "@/components/ui/status";
import { localize, localName } from "@/features/clinic-app/content-i18n";
import { requireCurrent } from "@/features/clinic-app/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("app.preview"))("title") };
}

/** ما هو جاهز للعامة فقط: خدمة لها طبيب، وطبيب له ساعات عمل. */
export default async function Page() {
  const [{ member, workspace }, t, locale] = await Promise.all([requireCurrent(), getTranslations("app.preview"), getLocale()]);
  const w = localize(workspace, locale);
  const lists = [
    { key: "services", rows: w.services.filter((s) => s.doctorIds.length).map((s) => ({ name: s.name, detail: t("minutes", { n: s.duration }) })) },
    { key: "doctors", rows: w.doctors.filter((d) => d.hours).map((d) => ({ name: d.name, detail: w.branches.find((b) => b.id === d.branchId)?.name })) },
    { key: "branches", rows: w.branches.map((b) => ({ name: b.name, detail: undefined })) },
  ] as const;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <RiseTitle text={t("title")} />
        <Status tone={w.site.published ? "good" : "pending"}>{t(w.site.published ? "live" : "draft")}</Status>
      </div>
      <p className="mt-1 max-w-[65ch] text-muted">{t("note")}</p>
      <div className="mt-6 overflow-hidden rounded-[20px] bg-paper">
        <p dir="ltr" className="truncate border-b border-line/60 px-6 py-3 text-center text-muted">{w.site.domain?.host ?? "clinicsy.example"}</p>
        <div className="fy-hero px-6 py-14 sm:px-10">
          <p className="text-3xl font-semibold text-balance"><bdi>{localName(member.name, locale)}</bdi></p>
          <p className="mt-1 text-lg"><bdi>{localName(member.city, locale)}</bdi></p>
        </div>
        <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-3">
          {lists.map(({ key, rows }) => (
            <section key={key}>
              <h2 className="mb-2 text-lg font-semibold">{t(key)}</h2>
              <ul>
                {rows.map((r) => <li key={r.name} className="border-t border-line/50 py-2.5"><bdi className="block">{r.name}</bdi>{r.detail && <bdi className="block text-sm text-muted">{r.detail}</bdi>}</li>)}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
