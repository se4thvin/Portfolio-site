import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const { channel, launchOptions, ...sharedUse } = base.use ?? {};

export default defineConfig({
  ...base,
  use: sharedUse,
  testMatch: "mobile.spec.ts",
  projects: [
    {
      name: "mobile-chrome",
      use: { browserName: "chromium", channel, launchOptions },
    },
    {
      name: "mobile-webkit",
      use: { browserName: "webkit" },
    },
  ],
});
