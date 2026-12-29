import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { LOCAL_ENV } from "./test/local-env";

// These tests need Postgres on this machine: npm run db:start
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["lib/**/*.dbtest.ts"],
    globalSetup: "./test/migrate.ts",
    env: LOCAL_ENV,
  },
});
