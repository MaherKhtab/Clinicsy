import { useTranslations } from "next-intl";
import { Status, type Tone } from "@/components/ui/status";
import type { SubscriptionStatus } from "@/features/overview/contract";
import type { Profile } from "./contract";

const accountTone: Record<Profile["account"], Tone> = { active: "good", suspended: "bad", closed: "off", deleted: "off" };
/** كل حالات الباك اند لها لون، و"none" لعيادة بلا اشتراك. */
export const subscriptionTone: Record<SubscriptionStatus | "none", Tone> = { active: "good", trialing: "pending", incomplete: "pending", past_due: "bad", unpaid: "bad", canceled: "off", none: "off" };

export function AccountBadge({ value }: { value: Profile["account"] }) {
  return <Status tone={accountTone[value]}>{useTranslations("clinics.account")(value)}</Status>;
}
export function SubscriptionBadge({ value = "none" }: { value?: SubscriptionStatus | "none" }) {
  return <Status tone={subscriptionTone[value]}>{useTranslations("overview.status")(value)}</Status>;
}
export function SiteBadge({ value }: { value: Profile["site"] }) {
  return <Status tone={value === "published" ? "good" : "pending"}>{useTranslations("clinics.site")(value)}</Status>;
}
