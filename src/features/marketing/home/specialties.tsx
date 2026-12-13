import { getTranslations } from "next-intl/server";
import { TEMPLATES } from "@/modules/website/templates";
import { Templates } from "./templates";
import { SpecialtySculpture, SpecialtyStage } from "./specialty-stage";
import { Section } from "./ui";

/** Specialty → the website template that exists for it in the backend (src/modules/website/templates.ts). */
const items = [
  { id: "dental", template: "dental" },
  { id: "derma", template: "dermatology" },
  { id: "eye", template: "ophthalmology" },
  { id: "physio", template: null },
  { id: "kids", template: null },
  { id: "general", template: null },
] as const;

/**
 * 4. Who it is for, beside the website each clinic can start from.
 * The list marks a ready-made template only where one really exists; the picker shows those templates
 * with their own colours, font and texts in the visitor's language.
 */
export async function Specialties() {
  const t = await getTranslations("site.specialties");
  const ready = new Set<string>(TEMPLATES.map((x) => x.key));
  return (
    <Section id="specialties">
      <SpecialtyStage>
      <div className="grid items-center gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <h2 id="specialties-title" className="home-section max-w-[22ch]">{t("title")}</h2>
          <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-muted">{t("lead")}</p>
        </div>
        <SpecialtySculpture className="mx-auto max-w-72 lg:max-w-96" />
      </div>
      <div className="mt-6 grid gap-x-12 gap-y-14 lg:grid-cols-[5fr_7fr]">
        <ul className="border-t border-line">
          {items.map(({ id, template }) => (
            <li key={id} className="border-b border-line py-4">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-lg font-semibold">{t(`items.${id}.name`)}</h3>
                {template && ready.has(template) && <span className="shrink-0 text-sm text-primary">{t("ready")}</span>}
              </div>
              <p className="mt-1 leading-relaxed text-muted">{t(`items.${id}.text`)}</p>
            </li>
          ))}
        </ul>
        <Templates />
      </div>
      </SpecialtyStage>
    </Section>
  );
}
