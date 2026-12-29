import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { testUtils } from "better-auth/plugins";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../lib/db/schema";
import { LOCAL_ENV } from "./local-env";

const auth = betterAuth({
  baseURL: LOCAL_ENV.BETTER_AUTH_URL,
  secret: LOCAL_ENV.BETTER_AUTH_SECRET,
  database: drizzleAdapter(drizzle(LOCAL_ENV.DATABASE_URL), { provider: "pg", schema }),
  plugins: [testUtils()],
});

/** Creates an account and signs it in without Google, which only works with the local database. */
export async function newAccount() {
  const { test } = await auth.$context;
  const user = await test.saveUser(test.createUser({ email: `${crypto.randomUUID()}@example.com` }));
  const { token, headers, cookies } = await test.login({ userId: user.id });
  return { id: user.id, email: user.email, token, headers, cookies };
}
