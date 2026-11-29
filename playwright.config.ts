import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 180_000,
  // next dev compiles each route on first hit; allow for that.
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // Uses the locally installed Chrome; set PW_CHANNEL="" after `npx playwright install chromium` to use bundled Chromium.
    channel: process.env.PW_CHANNEL ?? "chrome",
    locale: "de-DE",
  },
  webServer: {
    command: `npx tsx scripts/e2e-reset.ts && npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    env: {
      DATABASE_URL: "pglite://./.data/e2e",
      APP_URL: `http://localhost:${PORT}`,
      ROOT_DOMAIN: "localhost",
      SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-123",
      CRON_SECRET: "e2e-cron",
      EMAIL_PROVIDER: "console",
    },
  },
});
