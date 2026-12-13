/**
 * `npm run db:seed` — applies migrations and promotes PLATFORM_ADMIN_EMAILS to platform admins.
 * Optional demo data: SEED_DEMO=1 creates a demo clinic (owner demo@clinicsy.test / Demo-Password-1).
 */
import { createDatabase } from "../src/lib/db/driver";
import { runMigrations } from "../src/lib/db/migrate";
import { setDatabase } from "../src/lib/db/client";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");
const database = await createDatabase(url);
await runMigrations(database, console.log);
setDatabase(database);


if (process.env.SEED_DEMO === "1") {
  const { seedDemoClinic } = await import("../tests/helpers/fixtures");
  const demo = await seedDemoClinic({ email: "demo@clinicsy.test", password: "Demo-Password-1", slug: "demo" });
  const { seedDemoExtras, seedPatientExtras, seedTeamExtras } = await import("../src/lib/dev/demo-extras");
  console.log("demo extras:", await seedDemoExtras(demo.clinicId, demo.userId));
  console.log("patient extras:", await seedPatientExtras(demo.clinicId, demo.userId));
  console.log("team extras:", await seedTeamExtras(demo.clinicId, demo.userId));
  console.log(`demo clinic: /app/${demo.slug}  site: /site/${demo.slug}`);
}
const { promotePlatformAdmins } = await import("../src/modules/admin/service");
const emails = (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
console.log(`platform admins promoted: ${await promotePlatformAdmins(emails)}`);
await database.close();
