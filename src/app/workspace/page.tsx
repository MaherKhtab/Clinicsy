import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { RiseTitle } from "@/components/ui/fernly";
import { Logo } from "@/components/ui/logo";
import { chooseClinic } from "@/features/clinic-app/actions";
import { localName } from "@/features/clinic-app/content-i18n";
import { LanguageSwitch } from "@/features/clinic-app/language-switch";
import { findCurrent } from "@/features/clinic-app/store";
import { Mono } from "@/features/clinic-app/topbar";

/** عيادة واحدة تُفتح مباشرة، وأكثر من عيادة تعرض الاختيار. */
export default async function ChooseClinicPage() {
  const [{ list: raw, member, user }, t, locale] = await Promise.all([findCurrent(), getTranslations("app"), getLocale()]);
  const list = raw.map((m) => ({ ...m, name: localName(m.name, locale), city: localName(m.city, locale) }));
  if (list.length === 1) redirect("/workspace/dashboard");
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 py-6">
      <div className="flex items-center gap-3">
        <Logo className="size-10" />
        <span className="text-xl font-semibold">Clinicsy</span>
        <LanguageSwitch className="ms-auto" />
      </div>
      <main className="my-auto py-10">
        <p className="mb-2 text-muted"><bdi>{user.name}</bdi></p>
        <RiseTitle text={t(list.length ? "choose.title" : "choose.none")} />
        <p className="mt-2 max-w-[52ch] text-muted">{t(list.length ? "choose.body" : "choose.noneBody")}</p>
        <ul className="mt-8 grid gap-3">
          {list.map((m) => (
            <li key={m.clinicId}>
              <form action={chooseClinic}>
                <input type="hidden" name="clinicId" value={m.clinicId} />
                <button aria-label={t("choose.open", { name: m.name })} className="group flex w-full cursor-pointer items-center gap-4 rounded-[20px] bg-paper p-4 text-start transition-[translate,background-color] hover:-translate-y-0.5 hover:bg-sky/50 active:translate-y-0 active:bg-sky">
                  <Mono name={m.name} className="size-12 text-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg leading-snug font-medium"><bdi>{m.name}</bdi></span>
                    <span className="block text-muted">{t(`role.${m.role}`)}{t("alerts.join")}<bdi>{m.city}</bdi></span>
                  </span>
                  <span className="hidden text-end text-sm text-muted sm:block">
                    <span className="block">{t("choose.plan", { name: `⁨${m.plan}⁩` })}</span>
                    {m.clinicId === member?.clinicId && <span className="block text-good-ink">{t("choose.current")}</span>}
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
                </button>
              </form>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
