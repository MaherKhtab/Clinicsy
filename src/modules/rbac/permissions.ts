export const PERMISSIONS = [
  "appointments.read",
  "appointments.create",
  "appointments.update",
  "appointments.cancel",
  "patients.read",
  "patients.manage",
  "doctors.manage",
  "services.manage",
  "branches.manage",
  "website.edit",
  "website.publish",
  "billing.manage",
  "staff.invite",
  "settings.manage",
  "audit.read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export type RoleKey = "owner" | "admin" | "receptionist" | "doctor";
export const ASSIGNABLE_ROLES: RoleKey[] = ["admin", "receptionist", "doctor"];

export interface ClinicContext {
  clinicId: string;
  clinic: {
    id: string;
    slug: string;
    name: string;
    timezone: string;
    defaultLocale: "ar" | "de" | "en";
    currency: string;
    status: "active" | "suspended";
    onboardingStep: number;
    onboardingCompletedAt: Date | null;
  };
  userId: string;
  membershipId: string;
  roleKey: string;
  permissions: ReadonlySet<Permission>;
  /** null = all branches */
  branchIds: readonly string[] | null;
  /** set when the member is a doctor: restricts appointment visibility to own calendar */
  doctorId: string | null;
  /** read from users.email_verified_at on every request (P1-2) */
  emailVerified: boolean;
}
