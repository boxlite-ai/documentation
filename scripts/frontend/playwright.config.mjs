import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const port = 3947;
const baseURL = `http://localhost:${port}`;
const mobile = {
  viewport: { width: 320, height: 800 },
  isMobile: true,
  hasTouch: true,
  colorScheme: "dark",
};

export default defineConfig({
  forbidOnly: true,
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: "./test-results",
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "./playwright-report" }],
  ],
  webServer: {
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    command: `npm run dev -- --port ${port} --no-open --no-telemetry`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
  use: {
    baseURL,
    reducedMotion: "reduce",
    screenshot: "on",
    trace: "retain-on-failure",
  },
  projects: [
    ...["light", "dark"].flatMap(colorScheme => [
      {
        name: `desktop-chromium-${colorScheme}`,
        use: { browserName: "chromium", viewport: { width: 1440, height: 900 }, colorScheme },
      },
      {
        name: `mobile-chromium-${colorScheme}`,
        use: { browserName: "chromium", ...mobile, colorScheme },
      },
    ]),
    {
      name: "mobile-webkit",
      use: { browserName: "webkit", ...mobile },
      testMatch: "journeys.spec.mjs",
    },
  ],
});
