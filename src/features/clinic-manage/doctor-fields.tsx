import { field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hint, label } from "./ui";

type T = (key: string) => string;
type Doctor = { displayName: string; title: string | null; specialty: string | null; email: string | null; photoUrl: string | null; bio: string | null; serviceIds: string[] };

/** The doctor's fields (doctorSchema): identity, contact, website bio and the services they provide. */
export function DoctorFields({ t, services, d }: { t: T; services: { id: string; name: string }[]; d?: Doctor }) {
  return (
    <div className="@container grid gap-4">
      <div className="grid gap-4 @min-[32rem]:grid-cols-[8rem_minmax(0,1fr)]">
        <div className={label}><label htmlFor="title">{t("team.f.title")}</label><input id="title" name="title" maxLength={60} placeholder={t("team.f.titleHint")} defaultValue={d?.title ?? ""} className={field} /></div>
        <div className={label}><label htmlFor="displayName">{t("team.f.name")}</label><input id="displayName" name="displayName" required minLength={2} maxLength={120} defaultValue={d?.displayName} className={field} /></div>
      </div>
      <div className="grid gap-4 @min-[32rem]:grid-cols-2">
        <div className={label}><label htmlFor="specialty">{t("team.f.specialty")}</label><input id="specialty" name="specialty" maxLength={120} defaultValue={d?.specialty ?? ""} className={field} /></div>
        <div className={label}><label htmlFor="email">{t("team.f.email")}</label><input id="email" name="email" type="email" dir="ltr" maxLength={254} defaultValue={d?.email ?? ""} className={cn(field, "rtl:text-end")} /></div>
      </div>
      <div className={label}>
        <label htmlFor="photoUrl">{t("team.f.photo")}</label>
        <input id="photoUrl" name="photoUrl" type="url" dir="ltr" maxLength={500} aria-describedby="photoUrl-hint" defaultValue={d?.photoUrl ?? ""} className={cn(field, "rtl:text-end")} />
        <p id="photoUrl-hint" className={hint}>{t("team.f.photoHint")}</p>
      </div>
      <div className={label}><label htmlFor="bio">{t("team.f.bio")}</label><textarea id="bio" name="bio" rows={3} maxLength={2000} defaultValue={d?.bio ?? ""} className={cn(field, "h-auto resize-y py-2")} /></div>
      <fieldset>
        <legend className="mb-2">{t("team.f.services")}</legend>
        {services.length === 0 ? <p className={hint}>{t("team.f.noServices")}</p> : (
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <label key={s.id} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-field px-4 transition-colors has-checked:border-primary has-checked:bg-sky/60 has-focus-visible:outline-2 has-focus-visible:outline-primary">
                <input type="checkbox" name="serviceIds[]" value={s.id} defaultChecked={d ? d.serviceIds.includes(s.id) : true} className="size-4 accent-[var(--primary)]" />
                <bdi>{s.name}</bdi>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}
