import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, it } from "vitest";
import { createProfileStore } from "./profile-store";

let root: string;
let store: ReturnType<typeof createProfileStore>;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "p-"));
  store = createProfileStore(join(root, "profiles"));
});

const draft = { name: "Jane Doe", email: "jane@example.com", skills: ["React"] };

it("saves and reads back a profile", async () => {
  const saved = await store.create(draft);
  expect(saved.slug).toMatch(/^jane-doe-[a-f0-9]{6}$/);
  expect(await store.get(saved.slug)).toEqual(saved);
});

it("gives the same name two different slugs", async () => {
  expect((await store.create(draft)).slug).not.toBe((await store.create(draft)).slug);
});

it("uses a safe slug for a Thai name", async () => {
  expect((await store.create({ ...draft, name: "สมชาย ใจดี" })).slug).toMatch(/^user-[a-f0-9]{6}$/);
});

it("does not read outside its folder", async () => {
  await store.create(draft);
  await writeFile(join(root, "secret.json"), JSON.stringify(draft));
  expect(await store.get("../secret")).toBeNull();
});

it("returns null for an unknown slug", async () => {
  expect(await store.get("missing")).toBeNull();
});

it("returns null for a slug longer than a file name can be", async () => {
  await store.create(draft);
  expect(await store.get("a".repeat(300))).toBeNull();
});
