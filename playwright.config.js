import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  timeout: 150000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8412",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: { command: "npm start", port: 8412, reuseExistingServer: true },
  projects: [
    {
      name: "desktop",
      use: {
        browserName: "chromium",
        channel: "chrome",
        viewport: { width: 1366, height: 800 },
      },
    },
    {
      name: "touch",
      use: {
        browserName: "webkit",
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      },
    },
  ],
});
