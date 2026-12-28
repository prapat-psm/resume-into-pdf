import { expect, it } from "vitest";
import { scripts } from "../package.json";

// The app has no login, so other machines on the network must not reach it.
it.each(["dev", "start"] as const)("npm run %s listens on this machine only", (name) => {
  expect(scripts[name]).toContain("--hostname 127.0.0.1");
});
