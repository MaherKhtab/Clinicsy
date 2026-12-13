import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    globalSetup: ["./tests/helpers/pg-global-setup.ts"],
    environment: "node",
    env: { NODE_ENV: "test", SESSION_SECRET: "test-secret-test-secret-test-secret-00" },
    testTimeout: 30000,
    hookTimeout: 120000,
    pool: "forks",
  },
});
