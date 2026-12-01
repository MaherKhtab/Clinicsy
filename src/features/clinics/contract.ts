import { z } from "zod";
import type { PlanSpec } from "@/features/billing/plans";
import type { Platform } from "@/features/platform/contract";
import type { AuditEntry } from "@/lib/audit-chain";
import type { OverviewData } from "@/features/overview/contract";

const id = z.string().min(1);
const date = z.iso.datetime();

export const specialties = ["dental", "dermatology", "ophthalmology", "orthopedics", "gynecology", "pediatrics", "ent", "physio", "general"] as const;
export const accountStatuses = ["active", "suspended", "closed", "deleted"] as const;
export { subscriptionStatuses } from "@/features/overview/contract";

/** strictObject عمداً: أي حقل إضافي، كبيانات مريض، يُرفض ولا يصل إلى الواجهة. */
export const profileSchema = z.strictObject({
  id,
  code: z.string(),
  specialty: z.enum(specialties),
  email: z.string(),
  locale: z.enum(["ar", "en", "de"]),
  timeZone: z.string(),
  account: z.enum(accountStatuses),
  site: z.enum(["draft", "published"]),
  domain: z.strictObject({ host: z.string(), status: z.enum(["verified", "pending", "failed"]) }).nullable(),
  lastActivity: date,
  staff: z.array(
    z.strictObject({
      id,
      personId: id,
      name: z.string(),
      email: z.string(),
      role: z.enum(["owner", "admin", "doctor", "receptionist"]),
      status: z.enum(["active", "disabled"]),
      lastSeen: date.nullable(),
    }),
  ),
  usage: z.strictObject({ storageMb: z.number(), storageLimitMb: z.number(), doctors: z.number(), branches: z.number() }),
});
export type Profile = z.infer<typeof profileSchema>;

export const actionKinds = ["suspend", "reactivate", "cancel_subscription", "close", "delete_data"] as const;
export type ActionKind = (typeof actionKinds)[number];
export const permissions = ["clinics.create", ...actionKinds.map((k) => `clinics.${k}` as const)] as const;
export type Permission = (typeof permissions)[number];
export type Actor = { name: string; permissions: readonly (Permission | `platform.${string}`)[] };

export type { AuditEntry };
export type Ticket = OverviewData["tickets"][number] & { priority: "urgent" | "high" | "normal" | "low"; status: "open" | "waiting" | "solved"; openedAt: string };
/** سجل دفع مكتمل، منفصل عن الفواتير التي تحتاج معالجة. */
export type PaidInvoice = { id: string; number: string; clinicId: string; amountCents: number; currency: string; paidAt: string };

export type State = {
  overview: OverviewData;
  profiles: Record<string, Profile>;
  audit: AuditEntry[];
  tickets: Ticket[];
  paidInvoices: PaidInvoice[];
  plans: PlanSpec[];
  platform: Platform;
};

export const createSchema = z.object({
  name: z.string().trim().min(2, "name").max(80, "name"),
  city: z.string().trim().min(2, "city").max(60, "city"),
  email: z.string().trim().toLowerCase().pipe(z.email("email")),
  specialty: z.enum(specialties, "specialty"),
  planId: z.string().min(1, "plan"),
  locale: z.enum(["ar", "en", "de"], "locale"),
});

export const actionSchema = z.object({
  clinicId: id,
  kind: z.enum(actionKinds),
  reason: z.string().trim().min(10, "reason").max(500, "reason"),
  confirm: z.string().trim(),
});
