"use server";

import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";

const LOGIN_FAILED = "/?login=failed";

/** Better Auth answers with cookies in a header. An action has to pass them on to the browser itself. */
async function passOnCookies(from: Headers) {
  const store = await cookies();
  for (const [name, attributes] of parseSetCookieHeader(from.get("set-cookie") ?? "")) {
    store.set(name, attributes.value, toCookieOptions(attributes));
  }
}

export async function signIn(): Promise<void> {
  const started = await getAuth()
    .api.signInSocial({
      body: { provider: "google", callbackURL: "/", errorCallbackURL: LOGIN_FAILED },
      headers: await headers(),
      returnHeaders: true,
    })
    .catch(() => null);
  if (!started?.response.url) redirect(LOGIN_FAILED);

  await passOnCookies(started.headers);
  redirect(started.response.url);
}

export async function signOut(): Promise<void> {
  const ended = await getAuth().api.signOut({ headers: await headers(), returnHeaders: true });
  await passOnCookies(ended.headers);
  redirect("/");
}
