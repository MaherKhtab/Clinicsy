import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests of the new UI (/owner, /workspace) on sample data. Run `npm run build` first, then
 * `npm run test:e2e:ui`. The backend journey has its own config (playwright.config.ts, tests/e2e).
 */
const server = (port: number, env: Record<string, string> = {}) => ({
  command: `npx next start -p ${port}`,
  url: `http://localhost:${port}/icon.svg`,
  timeout: 60_000,
  env: {
    ENABLE_DEMO_UI: "1",
    // Sample data only: skip the /owner login (src/modules/admin/guard.ts). Never set this anywhere else.
    DEMO_NO_AUTH: "1",
    SESSION_SECRET: "e2e-ui-secret-e2e-ui-secret-e2e-ui-00",
    CLINIC_DB: ":memory:", OVERVIEW_DEMO: "", DEMO_ROLE: "",
    ...env,
  },
});

export default defineConfig({
  testDir: "tests/e2e-ui",
  workers: 2,
  timeout: 60_000,
  // بلا cookie تُختار اللغة من المتصفح كما في الباك اند، فنثبّت العربية للاختبارات.
  use: { baseURL: "http://localhost:3201", channel: process.env.PW_CHANNEL ?? "chrome", locale: "ar" },
  // 3201 للقراءة فقط، و3204 للاختبارات التي تغيّر البيانات.
  webServer: [server(3201), server(3202, { OVERVIEW_DEMO: "empty" }), server(3203, { OVERVIEW_DEMO: "error" }), server(3204), server(3205, { DEMO_ROLE: "viewer" })],
});
