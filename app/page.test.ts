import { expect, it, vi } from "vitest";

const { getUser, getOwn } = vi.hoisted(() => ({ getUser: vi.fn(), getOwn: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser }));
vi.mock("@/lib/profile-store", () => ({ profileStore: { getOwn } }));
vi.mock("./auth/actions", () => ({ signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("./actions", () => ({ createProfile: vi.fn(), deleteAccount: vi.fn() }));

import Home from "./page";

const open = () => Home({ params: Promise.resolve({}), searchParams: Promise.resolve({}) });

// Throwing is what makes Next.js show app/error.tsx.
it("shows the error page, not the sign-in button, when the database is down", async () => {
  getUser.mockRejectedValue(new Error("Database error ECONNREFUSED"));
  await expect(open()).rejects.toThrow("Database error");
});

it("shows the error page, not an account without a profile, when the profile cannot be read", async () => {
  getUser.mockResolvedValue({ id: "jane-id", email: "jane@example.com" });
  getOwn.mockRejectedValue(new Error("Database error ECONNREFUSED"));
  await expect(open()).rejects.toThrow("Database error");
});
