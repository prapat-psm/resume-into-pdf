import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { headers } from "next/headers";
import { db } from "./db";
import { safeDatabaseError } from "./db/error";
import * as schema from "./db/schema";

const DAY = 60 * 60 * 24;

// The app only needs to know who signed in, so what Google allows us to do is not kept.
const withoutTokens = async <T extends object>(account: T) => ({
  data: { ...account, accessToken: null, refreshToken: null, idToken: null },
});

const createAuth = () =>
  betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      },
    },
    session: { expiresIn: 30 * DAY, disableSessionRefresh: true },
    // A person is their Google account, not their email: a company can give an old address to someone new.
    account: { accountLinking: { enabled: false } },
    databaseHooks: {
      account: { create: { before: withoutTokens }, update: { before: withoutTokens } },
      session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } },
    },
    // Thrown errors are logged by us, because Better Auth would print the whole failed query.
    onAPIError: { errorURL: "/?login=failed", throw: true },
    // Only the message: the details of a database error can hold a session token or an email.
    logger: { log: (level, message) => console[level === "error" ? "error" : "warn"](`[auth] ${message.split("\n")[0]}`) },
    // No nextCookies() here: it also removes the cookie of an ended session while a form is being saved. That
    // makes Next.js draw the page again as signed out, and what the user typed is gone. See app/auth/actions.ts.
  });

let auth: ReturnType<typeof createAuth> | undefined;

/** Made on first use, because the settings are not there yet while the app is being built. */
export const getAuth = () => (auth ??= createAuth());

/** The signed-in account, or null. The email is for its owner only. Throws when the database is down: that does not mean the user is signed out. */
export async function getUser(): Promise<{ id: string; email: string } | null> {
  const requestHeaders = await headers();
  const session = await getAuth()
    .api.getSession({ headers: requestHeaders })
    .catch((error) => {
      throw safeDatabaseError(error);
    });
  return session && { id: session.user.id, email: session.user.email };
}

export async function getUserId(): Promise<string | null> {
  return (await getUser())?.id ?? null;
}
