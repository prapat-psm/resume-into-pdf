import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newAccount } from "@/test/accounts";

let requestHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

import { GET } from "@/app/api/auth/callback/google/route";
import { getAuth, getUser, getUserId } from "./auth";
import { db } from "./db";
import { account, session } from "./db/schema";

let jane: Awaited<ReturnType<typeof newAccount>>;
beforeEach(async () => {
  jane = await newAccount();
  requestHeaders = jane.headers;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("returns the id of the signed-in account", async () => {
  expect(await getUserId()).toBe(jane.id);
  expect(await getUser()).toEqual({ id: jane.id, email: jane.email });
});

it("returns null when nobody is signed in", async () => {
  requestHeaders = new Headers();
  expect(await getUserId()).toBeNull();
});

it("returns null for a session token that was not signed by this app", async () => {
  requestHeaders = new Headers({ cookie: `better-auth.session_token=${jane.token}.${"A".repeat(43)}%3D` });
  expect(await getUserId()).toBeNull();
});

it("returns null when the session has expired", async () => {
  await db.update(session).set({ expiresAt: new Date(0) }).where(eq(session.token, jane.token));
  expect(await getUserId()).toBeNull();
});

it("throws when the database is down, so the user does not look signed out", async () => {
  const log = ["log", "warn", "error"].map((name) => vi.spyOn(console, name as "log").mockImplementation(() => {}));
  vi.spyOn(db.$client, "query").mockRejectedValue(new Error("down") as never);
  const failure: Error = await getUserId().then(() => null!, (error) => error);
  expect(failure).toBeInstanceOf(Error);
  // A session token in a log is enough to sign in as that person.
  expect(JSON.stringify([failure.message, failure.stack, log.map((spy) => spy.mock.calls.map(String))])).not.toContain(jane.token);
});

const tokens = { accessToken: "secret-a", refreshToken: "secret-r", idToken: "secret-i" };
const noTokens = { accessToken: null, refreshToken: null, idToken: null };
const googleAccount = () => ({ userId: jane.id, providerId: "google", accountId: jane.id });
const savedAccount = async () => (await db.select().from(account).where(eq(account.userId, jane.id)))[0];

it("does not keep Google's tokens from the first sign-in", async () => {
  const { internalAdapter } = await getAuth().$context;
  await internalAdapter.createAccount({ ...googleAccount(), ...tokens });
  expect(await savedAccount()).toMatchObject({ accountId: jane.id, ...noTokens });
});

it("does not keep Google's tokens from a later sign-in", async () => {
  const { internalAdapter } = await getAuth().$context;
  const { id } = await internalAdapter.createAccount(googleAccount());
  await internalAdapter.updateAccount(id, tokens);
  expect(await savedAccount()).toMatchObject(noTokens);
});

it("does not keep the address or browser of a session", async () => {
  const { internalAdapter } = await getAuth().$context;
  const { token } = await internalAdapter.createSession(jane.id, false, { ipAddress: "10.0.0.1", userAgent: "Test" }, true);
  const [row] = await db.select().from(session).where(eq(session.token, token));
  expect(row).toMatchObject({ ipAddress: null, userAgent: null });
});

/** Goes to Google and back through the real code. Only Google's own answer is made up. */
async function signInWithGoogle(claims: { sub: string; email: string }) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const idToken = `${part({ alg: "RS256" })}.${part({ ...claims, name: "Jane Doe", email_verified: true })}.signature`;
  const google = vi.fn(async () =>
    Response.json({ access_token: "secret-a", refresh_token: "secret-r", id_token: idToken, token_type: "Bearer" }),
  );
  vi.stubGlobal("fetch", google);

  const cookiesOf = (headers: Headers) => headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
  const started = await getAuth().api.signInSocial({
    body: { provider: "google", callbackURL: "/", errorCallbackURL: "/?login=failed" },
    headers: new Headers(),
    returnHeaders: true,
  });
  const state = new URL(started.response.url!).searchParams.get("state");
  const back = await GET(
    new Request(`${process.env.BETTER_AUTH_URL}/api/auth/callback/google?code=from-google&state=${state}`, {
      headers: { cookie: cookiesOf(started.headers) },
    }),
  );
  expect(google).toHaveBeenCalledTimes(1);
  requestHeaders = new Headers({ cookie: cookiesOf(back.headers) });
  return { userId: await getUserId(), location: back.headers.get("location"), setCookie: back.headers.get("set-cookie") };
}

it("signs a new person in when Google sends them back, and knows them the next time", async () => {
  const claims = { sub: crypto.randomUUID(), email: `${crypto.randomUUID()}@example.com` };
  const first = await signInWithGoogle(claims);
  expect(first.location).toBe("/");
  expect(first.userId).toEqual(expect.any(String));
  expect(first.setCookie).toMatch(/session_token=[^;]+; Max-Age=2592000;.*HttpOnly/); // 30 days

  // The same Google account is the same person here, so they find their own profile again.
  expect((await signInWithGoogle(claims)).userId).toBe(first.userId);
  const saved = await db.select().from(account).where(eq(account.accountId, claims.sub));
  expect(saved).toEqual([expect.objectContaining({ userId: first.userId, ...noTokens })]);
});

// A company can give a leaver's address to someone new. Their Google account is another person.
it("does not open an account to another Google account with the same email", async () => {
  const email = `${crypto.randomUUID()}@example.com`;
  await signInWithGoogle({ sub: crypto.randomUUID(), email });
  const newcomer = await signInWithGoogle({ sub: crypto.randomUUID(), email });
  expect(newcomer.userId).toBeNull();
  expect(newcomer.location).toMatch(/^\/\?login=failed/);
});

it("explains a sign-in that the database interrupts, and leaves nothing half made", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const claims = { sub: crypto.randomUUID(), email: `${crypto.randomUUID()}@example.com` };
  // Refuses the session of this person only, so tests that run at the same time are not affected.
  const name = sql.identifier(`refuse_${claims.sub}`);
  await db.execute(sql`create function ${name}() returns trigger language plpgsql as $$ begin
    if exists (select 1 from "user" where id = new.user_id and email = ${sql.raw(`'${claims.email}'`)}) then
      raise exception 'refused';
    end if;
    return new;
  end $$`);
  await db.execute(sql`create trigger ${name} before insert on "session" for each row execute function ${name}()`);
  const interrupted = await signInWithGoogle(claims).finally(() => db.execute(sql`drop function ${name} cascade`));
  expect(interrupted.location).toMatch(/^\/\?login=failed/);
  const logged = log.mock.calls.flat().map((part) => (part instanceof Error ? `${part.message} ${part.cause}` : String(part)));
  expect(logged.join()).not.toMatch(/insert into|example\.com/);

  expect((await signInWithGoogle(claims)).userId).toEqual(expect.any(String));
});

it("does not make a session last longer by using it", async () => {
  const soon = new Date(Date.now() + 60_000);
  await db.update(session).set({ expiresAt: soon }).where(eq(session.token, jane.token));
  await getUserId();
  const [row] = await db.select().from(session).where(eq(session.token, jane.token));
  expect(row.expiresAt).toEqual(soon);
});
