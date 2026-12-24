const fs = require("fs");
const path = require("path");
const { defineConfig } = require("@playwright/test");

const PORT = Number(process.env.E2E_PORT) || 5077;
const baseURL = `http://127.0.0.1:${PORT}`;

// Prefer the locally installed Chrome on Windows so no browser download is
// needed for `npm run test:e2e`. CI (Ubuntu) uses Playwright's bundled Chromium.
const windowsChromePaths = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe")
];
const useChromeChannel =
  process.env.PLAYWRIGHT_CHANNEL === "chrome" ||
  (process.platform === "win32" && windowsChromePaths.some((candidate) => fs.existsSync(candidate)));

module.exports = defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.js",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    ...(useChromeChannel ? { channel: "chrome" } : {})
  },
  webServer: {
    command: "node tests/e2e/e2e-server.js",
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      E2E_PORT: String(PORT)
    }
  }
});
