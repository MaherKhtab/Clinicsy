import { Ban, Check, CircleCheck, Globe, Lock, Mail, Phone, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { REMINDER_LEAD_MS } from "@/modules/notifications/queue";
import { cta, wrap } from "../home/ui";

const roles = ["owner", "reception", "doctor", "patient"] as const;
type Role = (typeof roles)[number];
type T = Awaited<ReturnType<typeof getTranslations<"solutions">>>;

/**
 * /solutions: one section per person in the clinic. Each list matches the role's real permissions
 * (0003_reference_data.sql: receptionist = appointments + patients; doctor = own appointments, read patients;
 * admin = everything but billing) and the patient's booking flow.
 */
export async function SolutionsPage({ signedIn }: { signedIn: boolean }) {
  const [t, s, faq, pricing] = await Promise.all([getTranslations("solutions"), getTranslations("site.sample"), getTranslations("faq"), getTranslations("site.pricing")]);
  const reminderHours = Math.round(REMINDER_LEAD_MS / 3_600_000);
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const art: Record<Role, React.ReactNode> = {
    owner: <OwnerArt t={t} clinic={s("clinic")} plan={pricing("plans.professional")} />,
    reception: <ReceptionArt t={t} patients={s.raw("patients") as string[]} doctors={[s("doctor"), s("doctor2")]} />,
    doctor: <DoctorArt t={t} patients={s.raw("patients") as string[]} services={s.raw("services") as string[]} />,
    patient: <PatientArt t={t} clinic={s("clinic")} doctor={s("doctor")} service={s("service")} />,
  };

  return (
    <>
      <header className={cn(wrap, "py-14 lg:py-20")}>
        <h1 className="fy-rise max-w-[18ch] text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
        <p className="fy-rise mt-5 max-w-[60ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>
        <nav aria-label={t("jump")} className="fy-rise mt-8" style={step(2)}>
          <ul className="flex flex-wrap gap-2">
            {roles.map((r) => (
              <li key={r}>
                <a href={`#${r}`} className="block rounded-full border border-line bg-paper px-4 py-2 transition-colors hover:border-primary hover:text-primary">{t(`roles.${r}.tab`)}</a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {roles.map((r, i) => (
        <section key={r} id={r} aria-labelledby={`${r}-title`} className={cn("scroll-mt-18 py-20 md:py-24", i % 2 === 0 ? "border-y border-line bg-paper" : "")}>
          <div className={cn(wrap, "grid items-center gap-12 lg:grid-cols-2 lg:gap-16")}>
            <div className={cn(i % 2 === 1 && "lg:order-2")}>
              <p className="font-medium text-primary">{t(`roles.${r}.tab`)}</p>
              <h2 id={`${r}-title`} className="mt-2 text-3xl font-semibold tracking-tight text-balance md:text-4xl">{t(`roles.${r}.title`)}</h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-muted">{t(`roles.${r}.lead`)}</p>
              <ul className="mt-8 grid gap-4">
                {(t.raw(`roles.${r}.points`) as string[]).map((p) => (
                  <li key={p} className="flex gap-3 leading-relaxed">
                    <Check className="mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                    {p.replace("{reminderHours}", String(reminderHours))}
                  </li>
                ))}
              </ul>
            </div>
            <div aria-hidden="true" className={cn(i % 2 === 1 && "lg:order-1")}>{art[r]}</div>
          </div>
        </section>
      ))}

      <section aria-labelledby="solutions-close-title" className="border-t border-line bg-paper">
        <div className={cn(wrap, "flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center")}>
          <div>
            <h2 id="solutions-close-title" className="text-3xl font-semibold tracking-tight md:text-4xl">{t("close.title")}</h2>
            <p className="mt-3 text-lg text-muted">{t("close.text")}</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href={signedIn ? "/app" : "/signup"} className={cta("primary", "px-7")}>{faq(signedIn ? "close.dashboard" : "close.start")}</Link>
            <Link href="/site/demo" className={cta("quiet", "px-7")}>{faq("close.demo")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

const frame = "rounded-3xl border border-line bg-ground p-5 shadow-[0_40px_70px_-45px_color-mix(in_oklab,var(--ink)_45%,transparent)]";

/** Owner: the website about to be published, the team with roles, and billing kept to the owner. */
function OwnerArt({ t, clinic, plan }: { t: T; clinic: string; plan: string }) {
  return (
    <div className={frame}>
      <div className="rounded-2xl border border-line bg-paper p-4">
        <div className="flex items-center gap-2 text-sm">
          <Globe className="size-4 text-primary" />
          <span className="font-medium">{t("mock.website")}</span>
          <span className="ms-auto rounded-full bg-warn px-2.5 py-0.5 text-xs text-warn-ink">{t("mock.draft")}</span>
        </div>
        <div className="mt-3 h-20 rounded-xl bg-sky/60 p-3">
          <p className="text-sm font-semibold">{clinic}</p>
          <span className="mt-2 block h-1.5 w-2/3 rounded-full bg-paper" />
          <span className="mt-1.5 block h-1.5 w-1/2 rounded-full bg-paper" />
        </div>
        <span className="mt-3 block w-fit rounded-lg bg-primary px-3 py-1.5 text-sm text-on-primary">{t("mock.publish")}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line bg-paper p-4 text-sm">
          <p className="font-medium">{t("mock.team")}</p>
          <div className="mt-2 flex -space-x-2 rtl:space-x-reverse">
            {[0, 1, 2, 3].map((i) => <span key={i} className="grid size-8 place-items-center rounded-full border-2 border-paper bg-sky text-primary"><UserRound className="size-4" /></span>)}
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-paper p-4 text-sm">
          <p className="flex items-center gap-1.5 font-medium"><Lock className="size-3.5 text-primary" />{t("mock.billing")}</p>
          <p className="mt-2 text-lg font-semibold">{plan}</p>
        </div>
      </div>
    </div>
  );
}

/** Reception: two doctors' day with the channel of each booking, and a refused double booking. */
function ReceptionArt({ t, patients, doctors }: { t: T; patients: string[]; doctors: string[] }) {
  const src = { online: Globe, phone: Phone, desk: Store } as const;
  const cols: { time: string; patient: string; via: keyof typeof src }[][] = [
    [{ time: "09:00", patient: patients[0] ?? "", via: "online" }, { time: "10:30", patient: patients[2] ?? "", via: "phone" }],
    [{ time: "09:30", patient: patients[1] ?? "", via: "desk" }, { time: "11:00", patient: patients[3] ?? "", via: "online" }],
  ];
  return (
    <div className={frame}>
      <div className="grid grid-cols-2 gap-3">
        {cols.map((col, i) => (
          <div key={i} className="rounded-2xl border border-line bg-paper p-3">
            <p className="truncate text-sm font-medium">{doctors[i]}</p>
            <ul className="mt-3 grid gap-2">
              {col.map((a) => {
                const Icon = src[a.via];
                return (
                  <li key={a.time} className="rounded-xl bg-ground p-2.5 text-sm">
                    <span className="tabular-nums text-muted" dir="ltr">{a.time}</span>
                    <p className="truncate font-medium">{a.patient}</p>
                    <span className="mt-1 inline-flex items-center gap-1 text-xs text-primary"><Icon className="size-3" />{t(`mock.${a.via}`)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 rounded-xl bg-warn px-3 py-2.5 text-sm text-warn-ink"><Ban className="size-4 shrink-0" />{t("mock.taken")} <span dir="ltr" className="tabular-nums">· 10:30</span></p>
    </div>
  );
}

/** Doctor: only their own list, with done / no-show, and the admin note. */
function DoctorArt({ t, patients, services }: { t: T; patients: string[]; services: string[] }) {
  const rows = [["09:00", 0], ["10:30", 2], ["12:00", 3]] as const;
  return (
    <div className={frame}>
      <div className="rounded-2xl border border-line bg-paper p-4">
        <p className="font-medium">{t("mock.my")}</p>
        <ul className="mt-3 grid gap-2">
          {rows.map(([time, i], n) => (
            <li key={time} className={cn("flex items-center gap-3 rounded-xl border p-3 text-sm", n === 0 ? "border-primary bg-sky/40" : "border-line")}>
              <span className="tabular-nums text-muted" dir="ltr">{time}</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{patients[i]}</span>
                <span className="block truncate text-xs text-muted">{services[i]}</span>
              </span>
              {n === 0 && <span className="ms-auto inline-flex items-center gap-1 rounded-full bg-good px-2.5 py-1 text-xs text-good-ink"><CircleCheck className="size-3.5" />{t("mock.done")}</span>}
              {n === 1 && <span className="ms-auto rounded-full border border-line px-2.5 py-1 text-xs text-muted">{t("mock.noShow")}</span>}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 rounded-2xl border border-line bg-paper p-4 text-sm"><span className="font-medium">{t("mock.note")}:</span> <span className="text-muted">{t("mock.noteText")}</span></p>
    </div>
  );
}

/** Patient: the confirmation email with its private manage link. */
function PatientArt({ t, clinic, doctor, service }: { t: T; clinic: string; doctor: string; service: string }) {
  return (
    <div className={frame}>
      <div className="rounded-2xl border border-line bg-paper p-5">
        <p className="flex items-center gap-2 text-sm text-muted"><Mail className="size-4 text-primary" />{clinic}</p>
        <p className="mt-3 text-lg font-semibold">{t("mock.mail")}</p>
        <div className="mt-4 grid gap-1 rounded-xl bg-ground p-4 text-sm">
          <span className="font-medium">{service}</span>
          <span className="text-muted">{doctor}</span>
          <span className="tabular-nums text-muted" dir="ltr">10:30</span>
        </div>
        <span className="mt-4 block w-fit rounded-lg bg-primary px-4 py-2 text-sm text-on-primary">{t("mock.manage")}</span>
      </div>
    </div>
  );
}
