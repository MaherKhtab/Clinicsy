import { describe, expect, it, beforeAll } from "vitest";
import { sql, eq } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withAnon, withPlatform, withTenant, withUser } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";
import { appointments, clinics, doctors, patients, subscriptions, users, auditLogs, webhookEvents } from "@/lib/db/schema";
import { pgErrorCode } from "@/lib/errors";
import { loadClinicContext } from "@/modules/rbac/context";
import { createPatient, getPatient, listPatients } from "@/modules/patients/service";
import { bookByStaff } from "@/modules/appointments/service";
import { nextWeekday } from "../helpers/fixtures";
import { zonedToUtc } from "@/lib/time";

useTestDatabase();

type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let A: Seed, B: Seed;
let patientB: { id: string };

beforeAll(async () => {
  A = await seedDemoClinic();
  B = await seedDemoClinic();
  patientB = await createPatient(B.ctx, { fullName: "Bob Secret", email: "bob@b.test" });
  await createPatient(A.ctx, { fullName: "Alice", email: "alice@a.test" });
});

async function expectRlsError(p: Promise<unknown>) {
  const err = await p.then(() => null, (e) => e);
  expect(err, "expected the database to reject the write").not.toBeNull();
  // 42501 = insufficient_privilege / RLS WITH CHECK violation
  expect(pgErrorCode(err)).toBe("42501");
}

describe("RLS: database-level tenant isolation", () => {
  it("a tenant sees only its own rows", async () => {
    const rows = await withTenant({ clinicId: A.clinicId }, (tx) => tx.select().from(patients));
    expect(rows.length).toBe(1);
    expect(rows.every((r) => r.clinicId === A.clinicId)).toBe(true);
  });

  it("an explicit WHERE on another tenant's id still returns nothing", async () => {
    const rows = await withTenant({ clinicId: A.clinicId }, (tx) => tx.select().from(patients).where(eq(patients.id, patientB.id)));
    expect(rows).toEqual([]);
  });

  it("no tenant context ⇒ zero tenant rows (fail closed)", async () => {
    const rows = await withAnon((tx) => tx.select().from(patients));
    expect(rows).toEqual([]);
    const docs = await withAnon((tx) => tx.select().from(doctors));
    expect(docs).toEqual([]);
  });

  it("WITH CHECK blocks inserting rows for another clinic", async () => {
    await expectRlsError(withTenant({ clinicId: A.clinicId }, (tx) =>
      tx.insert(patients).values({ clinicId: B.clinicId, fullName: "Injected" })));
  });

  it("UPDATE/DELETE cannot touch another tenant's rows", async () => {
    const upd = await withTenant({ clinicId: A.clinicId }, (tx) =>
      tx.update(patients).set({ fullName: "pwned" }).where(eq(patients.id, patientB.id)).returning());
    expect(upd).toEqual([]);
    const del = await withTenant({ clinicId: A.clinicId }, (tx) => tx.delete(patients).where(eq(patients.id, patientB.id)).returning());
    expect(del).toEqual([]);
    const still = await withTenant({ clinicId: B.clinicId }, (tx) => tx.select().from(patients).where(eq(patients.id, patientB.id)));
    expect(still[0]?.fullName).toBe("Bob Secret");
  });

  it("composite FKs stop referencing another tenant's doctor from your own appointment", async () => {
    const date = nextWeekday(2);
    const err = await withTenant({ clinicId: A.clinicId }, async (tx) => {
      const [pa] = await tx.select().from(patients).limit(1);
      return tx.insert(appointments).values({
        clinicId: A.clinicId, branchId: A.branch.id, serviceId: A.service.id, patientId: pa!.id,
        doctorId: B.doctor.id, // other clinic
        startsAt: zonedToUtc(date, "10:00", "Europe/Berlin"), endsAt: zonedToUtc(date, "10:30", "Europe/Berlin"),
        blockedUntil: zonedToUtc(date, "10:30", "Europe/Berlin"),
      });
    }).then(() => null, (e) => e);
    expect(pgErrorCode(err)).toBe("23503"); // FK violation
  });

  it("tenant role cannot change billing state or escalate privileges", async () => {
    await expectRlsError(withTenant({ clinicId: A.clinicId }, (tx) =>
      tx.update(subscriptions).set({ status: "active" }).where(eq(subscriptions.clinicId, A.clinicId))));
    await expectRlsError(withUser(A.userId, (tx) =>
      tx.update(users).set({ isPlatformAdmin: true }).where(eq(users.id, A.userId))));
    await expectRlsError(withTenant({ clinicId: A.clinicId, userId: A.userId }, (tx) =>
      tx.update(clinics).set({ status: "active" }).where(eq(clinics.id, A.clinicId))));
    await expectRlsError(withTenant({ clinicId: A.clinicId }, (tx) => tx.select().from(webhookEvents)));
  });

  it("audit log is append-only for tenants", async () => {
    await expectRlsError(withTenant({ clinicId: A.clinicId }, (tx) => tx.update(auditLogs).set({ action: "x" })));
    await expectRlsError(withTenant({ clinicId: A.clinicId }, (tx) => tx.delete(auditLogs)));
  });

  it("a user can only see their own user row and co-members", async () => {
    const seen = await withUser(A.userId, (tx) => tx.select({ id: users.id }).from(users));
    expect(seen.map((u) => u.id)).toEqual([A.userId]);
  });

  it("tenant work runs as the non-bypass role", async () => {
    const role = await withTenant({ clinicId: A.clinicId }, async (tx) =>
      (await tx.execute(sql`select current_user as u, (select rolbypassrls from pg_roles where rolname = current_user) as b`)) as unknown as { rows: { u: string; b: boolean }[] });
    expect(role.rows[0]).toEqual({ u: "clinicsy_app", b: false });
  });

  it("P0-1: injected SQL in a tenant transaction cannot assume the BYPASSRLS platform role", async () => {
    // The tenant pool's login (clinicsy_tenant_login) is a member of clinicsy_app only.
    for (const stmt of ["SET LOCAL ROLE clinicsy_platform", "SET ROLE clinicsy_platform", "SET LOCAL ROLE clinicsy_platform_login"]) {
      const r = await withTenant({ clinicId: A.clinicId }, (tx) => tx.execute(sql.raw(stmt))).then(() => "allowed", (e) => pgErrorCode(e) ?? "error");
      expect(r, stmt).toBe("42501");
    }
    const session = await withTenant({ clinicId: A.clinicId }, async (tx) =>
      rowsOf<{ s: string; m: boolean }>(await tx.execute(sql`select session_user as s, pg_has_role(session_user, 'clinicsy_platform', 'MEMBER') as m`))[0]);
    expect(session).toEqual({ s: "clinicsy_tenant_login", m: false });
  });

  it("platform work runs on the platform login and may bypass RLS", async () => {
    const r = await withPlatform(async (tx) => rowsOf<{ u: string; n: number }>(await tx.execute(sql`select current_user as u, (select count(*)::int from patients) as n`))[0]);
    expect(r!.u).toBe("clinicsy_platform");
    expect(r!.n).toBeGreaterThanOrEqual(2); // sees both tenants
  });

  it("trial bootstrap: owner only, once, own tenant only", async () => {
    const call = (clinicId: string, ctxClinic: string, userId: string) =>
      withTenant({ clinicId: ctxClinic, userId }, (tx) => tx.execute(sql`SELECT bootstrap_trial_subscription(${clinicId}::uuid, 14)`))
        .then(() => "ok", (e) => pgErrorCode(e) ?? "error");
    expect(await call(A.clinicId, A.clinicId, A.userId)).toBe("42501"); // already has a subscription
    expect(await call(B.clinicId, A.clinicId, A.userId)).toBe("42501"); // other tenant
    expect(await call(A.clinicId, A.clinicId, B.userId)).toBe("42501"); // not the owner
  });
});

describe("Service layer: membership is resolved server-side", () => {
  it("a user who is not a member of clinic B cannot load its context", async () => {
    await expect(loadClinicContext(A.userId, B.slug)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("services never return foreign data even with a foreign id", async () => {
    await expect(getPatient(A.ctx, patientB.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    const list = await listPatients(A.ctx);
    expect(list.some((p) => p.id === patientB.id)).toBe(false);
  });

  it("forged context with another clinicId still cannot book against foreign resources", async () => {
    // A's ctx but pointing at B's branch/service: rows are invisible under A's tenant ⇒ not found
    await expect(bookByStaff(A.ctx, {
      branchId: B.branch.id, serviceId: B.service.id, doctorId: B.doctor.id,
      startsAt: zonedToUtc(nextWeekday(2), "10:00", "Europe/Berlin"),
      patient: { fullName: "X Y", email: "x@y.test", preferredLocale: "de", consentMarketing: false },
    })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
