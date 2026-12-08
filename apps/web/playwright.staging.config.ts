import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "staging-uat.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  use: {
    baseURL: "http://127.0.0.1:15174",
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
      command: "uv run uvicorn app.main:app --host 127.0.0.1 --port 18001",
      cwd: "../api",
      url: "http://127.0.0.1:18001/api/v1/health",
      reuseExistingServer: false,
      env: {
        APP_ENV: "staging",
        DATABASE_URL: "postgresql+psycopg://sims:sims_test_password@127.0.0.1:5434/sims_test",
        TEST_DATABASE_URL: "postgresql+psycopg://sims:sims_test_password@127.0.0.1:5434/sims_test",
        SESSION_SECRET: "staging-rc-session-secret",
        CSRF_SECRET: "staging-rc-csrf-secret",
        CORS_ORIGINS: "http://127.0.0.1:15174,http://localhost:15174",
      },
      timeout: 60_000,
    },
    {
      command: "npm run preview -- --host 127.0.0.1 --port 15174",
      url: "http://127.0.0.1:15174",
      reuseExistingServer: false,
      env: {
        VITE_API_PROXY_TARGET: "http://127.0.0.1:18001",
      },
      timeout: 60_000,
    },
  ],
});
