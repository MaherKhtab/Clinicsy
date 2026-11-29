/** Fresh embedded database for Playwright runs. */
import fs from "node:fs";
import { createPglite } from "../src/lib/db/driver";
import { runMigrations } from "../src/lib/db/migrate";

const dir = "./.data/e2e";
fs.rmSync(dir, { recursive: true, force: true });
const db = await createPglite(dir);
await runMigrations(db);
await db.close();
console.log("e2e database ready");
