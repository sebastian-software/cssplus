import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  forbidOnly: true,
  workers: 3,
  reporter: "list",
  use: { viewport: { width: 1280, height: 900 }, offline: true },
  projects: ["chromium", "firefox", "webkit"].map(browserName => ({
    name: browserName,
    use: {
      browserName,
      launchOptions: { executablePath: process.env[browserName.toUpperCase() + "_PATH"] },
    },
  })),
});
