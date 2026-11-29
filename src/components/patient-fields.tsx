import { Field } from "./ui";
import type { DictKey } from "@/lib/i18n/dictionaries";

export interface PatientValues {
  fullName?: string; email?: string | null; phone?: string | null; dateOfBirth?: string | null;
  preferredLocale?: string; consentMarketing?: boolean; adminNote?: string | null;
}

/** Administrative fields only — deliberately no medical fields. */
export function PatientFields({ t, v = {} }: { t: (k: DictKey) => string; v?: PatientValues }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("auth.fullName")} name="fullName"><input id="fullName" name="fullName" required minLength={2} defaultValue={v.fullName} className="input" /></Field>
        <Field label={t("patients.dob")} name="dateOfBirth"><input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={v.dateOfBirth ?? ""} className="input" /></Field>
        <Field label={t("common.email")} name="email"><input id="email" name="email" type="email" defaultValue={v.email ?? ""} className="input" /></Field>
        <Field label={t("common.phone")} name="phone"><input id="phone" name="phone" defaultValue={v.phone ?? ""} className="input" /></Field>
        <Field label={t("common.language")} name="preferredLocale">
          <select id="preferredLocale" name="preferredLocale" defaultValue={v.preferredLocale ?? "de"} className="input">
            <option value="de">Deutsch</option><option value="en">English</option><option value="ar">العربية</option>
          </select>
        </Field>
      </div>
      <Field label={t("patients.note")} name="adminNote"><textarea id="adminNote" name="adminNote" maxLength={500} defaultValue={v.adminNote ?? ""} className="input" /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="consentMarketing" defaultChecked={v.consentMarketing} /> {t("patients.marketing")}</label>
    </>
  );
}
