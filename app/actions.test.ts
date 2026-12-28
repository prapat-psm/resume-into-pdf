import { beforeEach, expect, it, vi } from "vitest";

const { create, redirect } = vi.hoisted(() => ({
  create: vi.fn(async () => ({ slug: "jane-abc123" })),
  redirect: vi.fn(),
}));
vi.mock("@/lib/profile-store", () => ({ profileStore: { create } }));
vi.mock("next/navigation", () => ({ redirect }));

import { createProfile } from "./actions";

beforeEach(() => vi.clearAllMocks());

function form(name: string, email: string, skills = ["React"]) {
  const data = new FormData();
  data.set("name", name);
  data.set("email", email);
  for (const skill of skills) data.append("skills", skill);
  return data;
}

it("rejects invalid input without saving", async () => {
  expect((await createProfile({}, form("", "bad"))).error).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

it("saves and redirects to the profile", async () => {
  await createProfile({}, form("Jane", "jane@example.com"));
  expect(create).toHaveBeenCalledWith({ name: "Jane", email: "jane@example.com", skills: ["React"] });
  expect(redirect).toHaveBeenCalledWith("/u/jane-abc123");
});

it("rejects a skill that is not in the dictionary", async () => {
  expect((await createProfile({}, form("Jane", "jane@example.com", ["<script>"]))).error).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

it("saves a profile with no skills", async () => {
  await createProfile({}, form("Jane", "jane@example.com", []));
  expect(create).toHaveBeenCalledWith({ name: "Jane", email: "jane@example.com", skills: [] });
});
