import { beforeEach, expect, it, vi } from "vitest";

const { api, redirect, setCookie } = vi.hoisted(() => ({
  api: { signInSocial: vi.fn(), signOut: vi.fn() },
  setCookie: vi.fn(),
  // Like Next.js, redirect stops the action by throwing.
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect ${url}`);
  }),
}));
const requestHeaders = new Headers({ cookie: "a=b" });
vi.mock("@/lib/auth", () => ({ getAuth: () => ({ api }) }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders, cookies: async () => ({ set: setCookie }) }));
vi.mock("next/navigation", () => ({ redirect }));

import { signIn, signOut } from "./actions";

beforeEach(() => vi.clearAllMocks());

it("sends the user to Google and back to the home page", async () => {
  api.signInSocial.mockResolvedValue({
    headers: new Headers({ "set-cookie": "state=abc; Path=/; Max-Age=300; HttpOnly; SameSite=Lax" }),
    response: { url: "https://google.test/consent" },
  });
  await expect(signIn()).rejects.toThrow("redirect https://google.test/consent");
  expect(api.signInSocial).toHaveBeenCalledWith({
    body: { provider: "google", callbackURL: "/", errorCallbackURL: "/?login=failed" },
    headers: requestHeaders,
    returnHeaders: true,
  });
  // Without this cookie the browser cannot prove that it started this sign-in.
  expect(setCookie).toHaveBeenCalledWith("state", "abc", expect.objectContaining({ httpOnly: true, sameSite: "lax" }));
});

it("explains when sign-in cannot start", async () => {
  api.signInSocial.mockRejectedValue(new Error("down"));
  await expect(signIn()).rejects.toThrow("redirect /?login=failed");
});

it("signs out", async () => {
  api.signOut.mockResolvedValue({ headers: new Headers({ "set-cookie": "session=; Max-Age=0; Path=/" }), response: { success: true } });
  await expect(signOut()).rejects.toThrow("redirect /");
  expect(api.signOut).toHaveBeenCalledWith({ headers: requestHeaders, returnHeaders: true });
  expect(setCookie).toHaveBeenCalledWith("session", "", expect.objectContaining({ maxAge: 0 }));
});
