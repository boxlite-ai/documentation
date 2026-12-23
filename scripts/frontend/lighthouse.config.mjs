import { defineConfig } from "@playwright/test";

export const live = process.env.LIGHTHOUSE_LIVE === "true";
const baseURL = live ? "https://docs.boxlite.ai" : "http://127.0.0.1:3948";

export default defineConfig({
  forbidOnly: true,
  testMatch: "tests/lighthouse.mjs",
  outputDir: "./lighthouse-reports",
  workers: 1,
  timeout: 5 * 60_000,
  reporter: "list",
  webServer: live ? undefined : {
    command: "bash serve-export.sh",
    url: baseURL,
    timeout: 180_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
  },
  use: { baseURL },
  projects: [{ name: "mobile" }, { name: "desktop" }],
});
