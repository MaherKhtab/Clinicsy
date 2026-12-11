import "server-only";
import { getTranslations } from "next-intl/server";
import type { AuthField } from "./auth-form";

const CODES = ["RATE_LIMITED", "INVALID_TOKEN", "UNAUTHENTICATED", "email_taken", "invalid_code", "too_many_codes"] as const;

/** Texts every auth form needs: error codes of the auth actions, the pending label, and field builders. */
export async function authTexts() {
  const t = await getTranslations("auth");
  const errors: Record<string, string> = { generic: t("errors.generic"), check: t("errors.check") };
  for (const c of CODES) errors[c] = t(`errors.${c}`);
  const fields = {
    fullName: (): AuthField => ({ name: "fullName", label: t("fields.fullName"), auto: "name", minLength: 2, error: t("errors.field.fullName") }),
    email: (): AuthField => ({ name: "email", label: t("fields.email"), type: "email", auto: "email", error: t("errors.field.email") }),
    password: (fresh: boolean, label = t("fields.password")): AuthField => ({
      name: "password", label, type: "password", auto: fresh ? "new-password" : "current-password",
      minLength: fresh ? 10 : undefined, hint: fresh ? t("fields.passwordHint") : undefined, error: t("errors.field.password"),
    }),
  };
  return { t, errors, pending: t("pending"), fields };
}
