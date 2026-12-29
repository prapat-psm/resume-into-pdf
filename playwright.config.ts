import { defineConfig, devices } from "@playwright/test";
import { LOCAL_ENV } from "./test/local-env";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./test/migrate.ts",
  use: { baseURL: LOCAL_ENV.BETTER_AUTH_URL },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  // Needs `npm run build` first, so the tests see what production serves.
  webServer: {
    command: "npm start -- --port 3100",
    port: 3100,
    env: LOCAL_ENV, // wins over .env.local, so the tests never reach the real database
  },
});
