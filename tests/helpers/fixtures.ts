/**
 * Builds realistic tenants through the REAL services (not raw inserts), so fixtures exercise the same
 * RLS paths, validation and plan guards as production code.
 */
import { eq } from "drizzle-orm";
import { signUp, verifyEmail } from "../../src/modules/auth/service";
import { withPlatform } from "../../src/lib/db/tenant";
import { notificationJobs } from "../../src/lib/db/schema";
import { createClinic } from "../../src/modules/clinics/service";
import { loadClinicContext } from "../../src/modules/rbac/context";
import { createBranch, setWeeklyHours } from "../../src/modules/branches/service";
import { createService } from "../../src/modules/services/service";
import { createDoctor } from "../../src/modules/doctors/service";
import { publish } from "../../src/modules/website/service";
import { resetRateLimits } from "../../src/lib/rate-limit";

let counter = 0;

export async function seedDemoClinic(opts: {
  email?: string; password?: string; slug?: string; timezone?: string; publishSite?: boolean; bufferMinutes?: number; verifyEmail?: boolean;
} = {}) {
  await resetRateLimits();
  counter++;
  const uniq = `${Date.now().toString(36)}${counter}`;
  const email = opts.email ?? `owner-${uniq}@example.test`;
  const password = opts.password ?? "Correct-Horse-9";
  const slug = opts.slug ?? `clinic-${uniq}`;
  const timezone = opts.timezone ?? "Europe/Berlin";
  const { userId } = await signUp({ fullName: "Owner Test", email, password, locale: "de" });
  if (opts.verifyEmail !== false) await confirmEmail(email);
  await createClinic(userId, { name: `Clinic ${uniq}`, slug, timezone, defaultLocale: "de", currency: "EUR", templateKey: "dental" });
  const ctx = await loadClinicContext(userId, slug);
  const branch = await createBranch(ctx, { name: "Main", timezone, address: "Hauptstr. 1", city: "Berlin" });
  // Mon–Fri 09:00–17:00 with a 12:00–13:00 break, Sat 09:00–12:00
  const rows = [1, 2, 3, 4, 5].flatMap((d) => [
    { weekday: d, startTime: "09:00", endTime: "17:00", kind: "open" as const },
    { weekday: d, startTime: "12:00", endTime: "13:00", kind: "break" as const },
  ]);
  rows.push({ weekday: 6, startTime: "09:00", endTime: "12:00", kind: "open" });
  await setWeeklyHours(ctx, { branchId: branch.id, doctorId: null, rows });
  const service = await createService(ctx, { name: "Check-up", durationMinutes: 30, bufferMinutes: opts.bufferMinutes ?? 0, priceCents: 5000, isPublic: true });
  const doctor = await createDoctor(ctx, { displayName: "Dr. A", serviceIds: [service.id] });
  const doctor2 = await createDoctor(ctx, { displayName: "Dr. B", serviceIds: [service.id] });
  if (opts.publishSite !== false && opts.verifyEmail !== false) await publish(ctx);
  return { userId, email, password, slug, ctx, clinicId: ctx.clinicId, branch, service, doctor, doctor2 };
}

/** Next local date (YYYY-MM-DD, in tz) that is the given weekday, at least `minDaysAhead` days out. */
export function nextWeekday(weekday: number, minDaysAhead = 2, tz = "Europe/Berlin"): string {
  const now = new Date();
  for (let i = minDaysAhead; i < minDaysAhead + 8; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    const [y, m, dd] = iso.split("-").map(Number) as [number, number, number];
    if (new Date(Date.UTC(y, m - 1, dd)).getUTCDay() === weekday) return iso;
  }
  throw new Error("unreachable");
}

/** Confirms an account through the real flow: token taken from the queued verification e-mail. */
export async function confirmEmail(email: string) {
  const jobs = await withPlatform((tx) => tx.select().from(notificationJobs).where(eq(notificationJobs.recipientEmail, email)));
  const url = String(jobs.filter((j) => j.kind === "email_verification").at(-1)?.payload.url ?? "");
  await verifyEmail(new URL(url).searchParams.get("token")!);
}
