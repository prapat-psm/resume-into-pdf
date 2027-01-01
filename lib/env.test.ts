import { afterEach, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";
import { LOCAL_ENV } from "@/test/local-env";
import { checkEnv } from "./env";

afterEach(() => vi.unstubAllEnvs());

it("accepts a complete set of settings", () => {
  expect(() => checkEnv(LOCAL_ENV)).not.toThrow();
});

it("names every setting that is missing", () => {
  expect(() => checkEnv({ ...LOCAL_ENV, DATABASE_URL: "", GOOGLE_CLIENT_ID: undefined })).toThrow(
    "DATABASE_URL, GOOGLE_CLIENT_ID",
  );
});

it("does not repeat a value in the error", () => {
  const failure = () => checkEnv({ ...LOCAL_ENV, BETTER_AUTH_URL: undefined });
  expect(failure).toThrow(expect.not.objectContaining({ message: expect.stringContaining(LOCAL_ENV.BETTER_AUTH_SECRET) }));
});

it("is checked when the server starts", () => {
  for (const [name, value] of Object.entries(LOCAL_ENV)) vi.stubEnv(name, value);
  expect(register).not.toThrow();
  vi.stubEnv("BETTER_AUTH_SECRET", "");
  expect(register).toThrow("BETTER_AUTH_SECRET");
});
