import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { db } from "./db";
import { safeDatabaseError } from "./db/error";
import * as schema from "./db/schema";

const DAY = 60 * 60 * 24;

// The app only needs to know who signed in, so what Google allows us to do is not kept.
const withoutTokens = async <T extends object>(account: T) => ({
  data: { ...account, accessToken: null, refreshToken: null, idToken: null },
});

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
  session: { expiresIn: 30 * DAY },
  databaseHooks: {
    account: { create: { before: withoutTokens }, update: { before: withoutTokens } },
    session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } },
  },
  onAPIError: { errorURL: "/?login=failed" },
  // Only the message: the details of a database error can hold a session token or an email.
  logger: { log: (level, message) => console[level === "error" ? "error" : "warn"](`[auth] ${message.split("\n")[0]}`) },
  plugins: [nextCookies()], // must stay last
});

/** The signed-in account, or null. Throws when the database is down: that does not mean the user is signed out. */
export async function getUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() }).catch((error) => {
    throw safeDatabaseError(error);
  });
  return session?.user.id ?? null;
}
