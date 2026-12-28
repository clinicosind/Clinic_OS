import { defineConfig, devices } from "@playwright/test";

// Which site to test. Example: E2E_URL=https://your-site npm run e2e
const baseURL = process.env.E2E_URL || "http://localhost:3000";

export default defineConfig({
  testDir: ".",
  outputDir: "../outputs/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: true,
  reporter: "list",
  use: { baseURL, actionTimeout: 15_000, screenshot: "only-on-failure", ...devices["Desktop Chrome"] },
});
