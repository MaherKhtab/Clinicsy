import { field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hint, label } from "./ui";

type S = { name: string; description: string | null; durationMinutes: number; bufferMinutes: number; priceCents: number | null; isPublic: boolean };

/** The service form fields: name, description, durationMinutes, bufferMinutes, price (in units; serviceInput turns it into cents), isPublic. */
export function ServiceFields({ t, s, currency }: { t: (k: string, v?: Record<string, string>) => string; s?: S; currency: string }) {
  return (
    <div className="grid gap-4 @min-[32rem]:grid-cols-3">
      <div className={cn(label, "@min-[32rem]:col-span-3")}><label htmlFor="sv-name">{t("sv.f.name")}</label><input id="sv-name" name="name" required minLength={2} maxLength={120} defaultValue={s?.name} className={field} /></div>
      <div className={cn(label, "@min-[32rem]:col-span-3")}><label htmlFor="sv-desc">{t("sv.f.description")}</label><textarea id="sv-desc" name="description" rows={3} maxLength={1000} defaultValue={s?.description ?? ""} className={cn(field, "h-auto py-2.5")} /></div>
      <div className={label}><label htmlFor="sv-dur">{t("sv.f.duration")}</label><input id="sv-dur" name="durationMinutes" type="number" lang="en" inputMode="numeric" required min={5} max={480} step={5} defaultValue={s?.durationMinutes ?? 30} className={cn(field, "tabular-nums")} /></div>
      <div className={label}><label htmlFor="sv-buf">{t("sv.f.buffer")}</label><input id="sv-buf" name="bufferMinutes" type="number" lang="en" inputMode="numeric" min={0} max={120} step={5} defaultValue={s?.bufferMinutes ?? 0} className={cn(field, "tabular-nums")} /></div>
      <div className={label}>
        <label htmlFor="sv-price">{t("sv.f.price", { cur: currency })}</label>
        <input id="sv-price" name="price" type="number" lang="en" inputMode="decimal" min={0} max={100000} step="0.01" defaultValue={s?.priceCents != null ? s.priceCents / 100 : ""} className={cn(field, "tabular-nums")} aria-describedby="sv-price-hint" />
        <span id="sv-price-hint" className={hint}>{t("sv.f.priceHint")}</span>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 @min-[32rem]:col-span-3">
        <input type="checkbox" name="isPublic" defaultChecked={s?.isPublic ?? true} className="size-5 accent-[var(--primary)]" />
        <span>{t("sv.f.public")}</span>
      </label>
    </div>
  );
}
