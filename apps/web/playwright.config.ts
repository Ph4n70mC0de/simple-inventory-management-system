import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "sims-e2e.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  use: {
    baseURL: "http://127.0.0.1:15173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "uv run uvicorn app.main:app --host 127.0.0.1 --port 18000",
      cwd: "../api",
      url: "http://127.0.0.1:18000/api/v1/health",
      reuseExistingServer: false,
      env: {
        APP_ENV: "test",
        DATABASE_URL: "postgresql+psycopg://sims:sims_test_password@127.0.0.1:5434/sims_test",
        TEST_DATABASE_URL: "postgresql+psycopg://sims:sims_test_password@127.0.0.1:5434/sims_test",
        SESSION_SECRET: "e2e-session-secret",
        CSRF_SECRET: "e2e-csrf-secret",
        CORS_ORIGINS: "http://127.0.0.1:15173,http://localhost:15173",
      },
      timeout: 60_000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 15173",
      url: "http://127.0.0.1:15173",
      reuseExistingServer: false,
      env: {
        VITE_API_PROXY_TARGET: "http://127.0.0.1:18000",
      },
      timeout: 60_000,
    },
  ],
});
