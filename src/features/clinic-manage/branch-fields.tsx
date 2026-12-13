import { field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { label } from "./ui";

type B = { name: string; address: string | null; city: string | null; phone: string | null; timezone: string };

/** The branch form fields (names read by branchSchema: name, address, city, phone, timezone). */
export function BranchFields({ t, b, tz }: { t: (k: string) => string; b?: B; tz: string }) {
  return (
    <div className="grid gap-4 @min-[32rem]:grid-cols-2">
      <div className={cn(label, "@min-[32rem]:col-span-2")}><label htmlFor="br-name">{t("br.f.name")}</label><input id="br-name" name="name" required minLength={2} maxLength={120} defaultValue={b?.name} className={field} /></div>
      <div className={cn(label, "@min-[32rem]:col-span-2")}><label htmlFor="br-address">{t("br.f.address")}</label><input id="br-address" name="address" maxLength={200} defaultValue={b?.address ?? ""} className={field} /></div>
      <div className={label}><label htmlFor="br-city">{t("br.f.city")}</label><input id="br-city" name="city" maxLength={80} defaultValue={b?.city ?? ""} className={field} /></div>
      <div className={label}><label htmlFor="br-phone">{t("br.f.phone")}</label><input id="br-phone" name="phone" type="tel" dir="ltr" maxLength={40} defaultValue={b?.phone ?? ""} className={cn(field, "rtl:text-end")} /></div>
      <div className={cn(label, "@min-[32rem]:col-span-2")}><label htmlFor="br-tz">{t("br.f.timezone")}</label><input id="br-tz" name="timezone" required dir="ltr" defaultValue={b?.timezone ?? tz} className={cn(field, "rtl:text-end")} /></div>
    </div>
  );
}
