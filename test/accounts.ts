import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { testUtils } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../lib/db/schema";
import { LOCAL_ENV } from "./local-env";

const db = drizzle(LOCAL_ENV.DATABASE_URL);
const auth = betterAuth({
  baseURL: LOCAL_ENV.BETTER_AUTH_URL,
  secret: LOCAL_ENV.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  plugins: [testUtils()],
});

/** Creates an account and signs it in without Google, which only works with the local database. */
export async function newAccount(email = `${crypto.randomUUID()}@example.com`) {
  const { test } = await auth.$context;
  const user = await test.saveUser(test.createUser({ email }));
  const { token, headers, cookies } = await test.login({ userId: user.id });
  return { id: user.id, email: user.email, token, headers, cookies };
}

/** Signs an existing account in again, as in another tab. */
export async function signInAgain(userId: string) {
  const { test } = await auth.$context;
  return (await test.login({ userId })).cookies;
}

/** What happens when a session runs out: the browser still has the cookie, the server no longer knows it. */
export async function endSessions(userId: string) {
  await db.delete(schema.session).where(eq(schema.session.userId, userId));
}

/** Gives the account a link as it was made before links ended with a uuid. */
export async function useOldLink(userId: string): Promise<string> {
  const slug = `jane-doe-${crypto.randomUUID().replaceAll("-", "").slice(16)}`;
  await db.update(schema.profile).set({ slug }).where(eq(schema.profile.ownerId, userId));
  return slug;
}
