import { defineConfig, devices } from "@playwright/test";

const port = 3100;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  // Needs `npm run build` first, so the tests see what production serves.
  webServer: {
    command: `npm start -- --port ${port}`,
    port,
    env: { PROFILE_DIR: "test-results/profiles" },
  },
});
