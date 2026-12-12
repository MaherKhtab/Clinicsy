import {
  Activity, Banknote, ContactRound, Cookie, CreditCard, Crown, Earth, Languages, LifeBuoy, ReceiptText, Share2, ShieldCheck,
  SlidersHorizontal, UsersRound, type LucideIcon,
} from "lucide-react";
import type { SettingsSectionId } from "./registry";

export const SETTINGS_ICONS: Record<SettingsSectionId, LucideIcon> = {
  general: SlidersHorizontal, localization: Earth, social: Share2, cookies: Cookie,
  privacy: ShieldCheck, status: Activity, language: Languages, support: LifeBuoy,
  plan: Crown, billing: ReceiptText, users: UsersRound, payments: Banknote, checkout: CreditCard, customers: ContactRound,
};
