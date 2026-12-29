import { expect, it } from "vitest";
import { LOCAL_ENV } from "@/test/local-env";
import { checkEnv } from "./env";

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
