import { createDatabase } from "../src/lib/db/driver";
import { runMigrations } from "../src/lib/db/migrate";

const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error("MIGRATION_DATABASE_URL or DATABASE_URL is required");
  process.exit(1);
}
const db = await createDatabase(url);
await runMigrations(db, (m) => console.log(m));
await db.close();
console.log("migrations up to date");
