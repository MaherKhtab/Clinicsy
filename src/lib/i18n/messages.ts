import type { FormMessages } from "@/components/action-form";
import type { I18n } from "./server";
import type { DictKey } from "./dictionaries";

const CODES = [
  "VALIDATION", "FORBIDDEN", "NOT_FOUND", "CONFLICT", "SLOT_UNAVAILABLE", "PLAN_LIMIT", "RATE_LIMITED",
  "INVALID_TOKEN", "UNAUTHENTICATED", "BILLING_NOT_CONFIGURED", "email_taken", "slug_taken", "email_not_verified", "invalid_code", "too_many_codes", "cannot_grant_permissions", "role_in_use", "in_past", "slot_required",
] as const;

export function formMessages(i18n: I18n, success?: DictKey): FormMessages {
  const errors: Record<string, string> = { INTERNAL: i18n.t("state.error") };
  for (const c of CODES) errors[c] = i18n.t(`error.${c}` as DictKey);
  return { errors, success: success ? i18n.t(success) : undefined };
}
