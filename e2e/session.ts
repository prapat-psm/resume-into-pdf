import type { BrowserContext } from "@playwright/test";
import { newAccount } from "../test/accounts";

/** Signs a new account in without Google. Returns the account's id. */
export async function signInAsNewUser(context: BrowserContext): Promise<string> {
  const { id, cookies } = await newAccount();
  await context.addCookies(cookies);
  return id;
}
