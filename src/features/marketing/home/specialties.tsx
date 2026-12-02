import { Baby, Droplet, PersonStanding, ScanEye, Smile, Stethoscope } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { TEMPLATES } from "@/modules/website/templates";
import { Heading, Screen } from "./ui";

/** Specialty → the website template that exists for it in the backend (src/modules/website/templates.ts). */
const items = [
  { id: "dental", icon: Smile, template: "dental" },
  { id: "derma", icon: Droplet, template: "dermatology" },
  { id: "eye", icon: ScanEye, template: "ophthalmology" },
  { id: "physio", icon: PersonStanding, template: null },
  { id: "kids", icon: Baby, template: null },
  { id: "general", icon: Stethoscope, template: null },
] as const;

/** 6. Specialties: the kinds of clinic the platform is for. The badge is shown only where a template really exists. */
export async function Specialties() {
  const t = await getTranslations("site.specialties");
  const ready = new Set<string>(TEMPLATES.map((x) => x.key));
  return (
    <Screen id="specialties">
      <Heading id="specialties" title={t("title")} lead={t("lead")} />
      <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ id, icon: Icon, template }) => (
          <li key={id} className="flex flex-col rounded-3xl border border-line bg-paper p-6">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-sky text-primary"><Icon className="size-6" aria-hidden="true" /></span>
              {template && ready.has(template) && <span className="rounded-full bg-good px-3 py-1 text-xs text-good-ink">{t("ready")}</span>}
            </div>
            <h3 className="mt-5 text-xl font-semibold">{t(`items.${id}.name`)}</h3>
            <p className="mt-2 leading-relaxed text-muted">{t(`items.${id}.text`)}</p>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
