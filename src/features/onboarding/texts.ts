import "server-only";
import { getTranslations } from "next-intl/server";
import type { WizardErrors } from "./wizard-form";

const CODES = ["slug_taken", "PLAN_LIMIT", "RATE_LIMITED", "FORBIDDEN"] as const;
const FIELDS = ["default", "name", "displayName", "slug", "reserved_slug", "durationMinutes", "bufferMinutes", "priceCents", "rows"] as const;

export async function wizardTexts() {
  const t = await getTranslations("onboarding");
  const errors: WizardErrors = {
    generic: t("errors.generic"),
    check: t("errors.check"),
    codes: Object.fromEntries(CODES.map((c) => [c, t(`errors.${c}`)])),
    field: Object.fromEntries(FIELDS.map((f) => [f, t(`errors.field.${f}`)])),
  };
  // The slug schema reports invalid_slug; the address hint already says what is allowed.
  errors.field.invalid_slug = errors.field.slug!;
  return { t, errors, submit: t("next"), pending: t("pending") };
}
