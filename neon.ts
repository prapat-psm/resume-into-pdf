import { defineConfig } from "@neon/config/v1";

// Read by the Neon CLI only. The app uses Postgres, and signs people in with its own Better Auth.
export default defineConfig({
  auth: false,
  // The default branch and existing branches keep their settings. A new branch removes itself after a week.
  branch: (branch) => (branch.isDefault || branch.exists ? {} : { ttl: "7d" }),
});
