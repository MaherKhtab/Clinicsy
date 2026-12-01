import { planLimits, type PlanKey } from "./limits";

export type PlanSpec = {
  id: string;
  name: string;
  monthlyCents: number;
  yearlyCents: number;
  currency: string;
  staff: number;
  doctors: number;
  branches: number;
  storageMb: number;
  languages: number;
  domains: number;
  booking: boolean;
  reminders: boolean;
  customRoles: boolean;
  support: "email" | "priority";
  status: "selling" | "stopped";
  /** الأحدث أولاً، وفيها دائماً نسخة "created" على الأقل. */
  versions: [PlanVersion, ...PlanVersion[]];
};
export type PlanVersion = { version: number; at: string; change: "created" | "limits" | "stopped" };

const spec = (id: PlanKey, name: string, monthlyCents: number, rest: Pick<PlanSpec, "staff" | "languages" | "domains" | "support" | "versions">): PlanSpec => ({
  id, name, monthlyCents, yearlyCents: monthlyCents * 12, currency: "EUR", booking: true, reminders: true, customRoles: true, status: "selling",
  doctors: planLimits[id].doctors, branches: planLimits[id].branches, storageMb: planLimits[id].storageMb, ...rest,
});

/** السعر الشهري وحدود الموظفين والأطباء والفروع واللغات والدومين من migration المشروع. الباقي قيم تجريبية. */
export const planSpecs: PlanSpec[] = [
  spec("starter", "Starter", 4900, { staff: 3, languages: 2, domains: 0, support: "email", versions: [{ version: 2, at: "2026-05-04T09:00:00Z", change: "limits" }, { version: 1, at: "2025-05-20T09:00:00Z", change: "created" }] }),
  spec("professional", "Professional", 9900, { staff: 10, languages: 3, domains: 1, support: "email", versions: [{ version: 2, at: "2026-05-04T09:00:00Z", change: "limits" }, { version: 1, at: "2025-05-20T09:00:00Z", change: "created" }] }),
  spec("multi_location", "Multi-location", 19900, { staff: 50, languages: 3, domains: 5, support: "priority", versions: [{ version: 1, at: "2025-05-20T09:00:00Z", change: "created" }] }),
  {
    id: "basic", name: "Basic", monthlyCents: 2900, yearlyCents: 34800, currency: "EUR", staff: 1, doctors: 1, branches: 1, storageMb: 1024, languages: 1, domains: 0,
    booking: true, reminders: false, customRoles: false, support: "email", status: "stopped",
    versions: [{ version: 2, at: "2026-02-10T09:00:00Z", change: "stopped" }, { version: 1, at: "2025-05-20T09:00:00Z", change: "created" }],
  },
];
