import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { beforeEach, expect, it } from "vitest";
import { newAccount } from "@/test/accounts";
import { db } from "./db";
import { account, profile, session, user } from "./db/schema";
import { createProfileStore, isLinkTo, profileStore } from "./profile-store";

const UUID = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const draft = { name: "Jane Doe", position: "Senior Frontend Developer", email: "jane@example.com", skills: ["React"] };

let jane: string;
beforeEach(async () => {
  jane = (await newAccount()).id;
});

it("saves and reads back a profile", async () => {
  const { slug } = await profileStore.save(jane, draft);
  expect(slug).toMatch(new RegExp(`^jane-doe-senior-frontend-developer-${UUID}$`));
  expect(await profileStore.getOwn(jane)).toEqual({ ...draft, slug, shared: false });
});

it("has nothing before the first save", async () => {
  expect(await profileStore.getOwn(jane)).toBeNull();
});

it.each([
  ["สมชาย ใจดี", "Developer", "user-developer"],
  ["Jane Doe", "", "jane-doe"],
  ["Jane Doe", "นักพัฒนา", "jane-doe"],
])("makes a safe link for %j, %j", async (name, position, words) => {
  const { slug } = await profileStore.save(jane, { ...draft, name, position });
  expect(slug).toMatch(new RegExp(`^${words}-${UUID}$`));
  await profileStore.setShared(jane, true);
  expect(await profileStore.getPublic(slug)).toMatchObject({ name, position });
});

it("replaces the profile and puts the new name and position in its link", async () => {
  const { slug: first } = await profileStore.save(jane, draft);
  const next = { name: "Janet", position: "Team Lead", email: "janet@example.com", skills: [] };
  const { slug } = await profileStore.save(jane, next);
  expect(slug).toBe(`janet-team-lead-${first.slice(-36)}`);
  expect(await profileStore.getOwn(jane)).toEqual({ ...next, slug, shared: false });
  await profileStore.setShared(jane, true);
  // A link that was shared before still leads to the same person.
  expect(await profileStore.getPublic(first)).toEqual({ name: "Janet", position: "Team Lead", skills: [], slug });
});

it("gives a link from before the uuid a new one on the next save", async () => {
  const old = `s-e-n-i-o-r-d-e-v-${crypto.randomUUID().replaceAll("-", "").slice(16)}`;
  await profileStore.save(jane, draft);
  await db.update(profile).set({ slug: old }).where(eq(profile.ownerId, jane));
  const { slug } = await profileStore.save(jane, draft);
  expect(slug).toMatch(new RegExp(`^jane-doe-senior-frontend-developer-${UUID}$`));
  await profileStore.setShared(jane, true);
  expect(await profileStore.getPublic(slug)).toMatchObject({ name: "Jane Doe", slug });
  expect(await profileStore.getPublic(old)).toBeNull();
});

it("gives one link when several tabs save at once", async () => {
  const saved = await Promise.all([1, 2, 3, 4].map(() => profileStore.save(jane, draft)));
  expect(new Set(saved.map(({ slug }) => slug)).size).toBe(1);
});

it("shows a visitor the name, position, skills and link only", async () => {
  const { slug } = await profileStore.save(jane, draft);
  await profileStore.setShared(jane, true);
  expect(await profileStore.getPublic(slug)).toEqual({
    name: "Jane Doe",
    position: "Senior Frontend Developer",
    skills: ["React"],
    slug,
  });
});

it("shows a profile to visitors only while its owner shares it", async () => {
  const { slug: first } = await profileStore.save(jane, draft);
  const { slug } = await profileStore.save(jane, { ...draft, name: "Janet" });
  const seen = async () => [await profileStore.getPublic(slug), await profileStore.getPublic(first)];
  expect(await seen()).toEqual([null, null]);

  await profileStore.setShared(jane, true);
  expect(await seen()).toMatchObject([{ slug }, { slug }]);
  expect((await profileStore.getOwn(jane))?.shared).toBe(true);

  await profileStore.setShared(jane, false);
  expect(await seen()).toEqual([null, null]);
});

it.each([true, false])("keeps shared = %j when the profile is saved again", async (shared) => {
  await profileStore.save(jane, draft);
  await profileStore.setShared(jane, shared);
  await profileStore.save(jane, draft);
  expect((await profileStore.getOwn(jane))?.shared).toBe(shared);
});

it("shares and hides only the profile of the given account", async () => {
  const somchai = (await newAccount()).id;
  await profileStore.save(jane, draft);
  await profileStore.save(somchai, draft);
  await profileStore.setShared(somchai, true);
  expect((await profileStore.getOwn(jane))?.shared).toBe(false);
  await profileStore.setShared(jane, true);
  await profileStore.setShared(somchai, false);
  expect((await profileStore.getOwn(jane))?.shared).toBe(true);
});

const uuid = "0f8b3c1e-5d2a-4b6f-9c7d-1a2b3c4d5e6f";
const beforeUuid = "s-e-n-i-o-r-1c6158a72a931f67";
it.each([
  ["the same link", `janet-${uuid}`, `janet-${uuid}`, true],
  ["the words of an earlier name", `janet-${uuid}`, `jane-doe-${uuid}`, true],
  ["another uuid", `janet-${uuid}`, `janet-${uuid.replace("0f", "1f")}`, false],
  ["the words without the uuid", `janet-${uuid}`, "janet", false],
  ["the same link from before the uuid", beforeUuid, beforeUuid, true],
  ["another link from before the uuid", beforeUuid, "j-a-n-e-1c6158a72a931f67", false],
])("knows if a link leads to the owner's profile: %s", (_, current, link, expected) => {
  expect(isLinkTo(current, link)).toBe(expected);
});

// No access rules in the database stand behind the code, so this is the test that matters most.
it("keeps two accounts apart", async () => {
  const somchai = (await newAccount()).id;
  const { slug } = await profileStore.save(jane, draft);
  expect(await profileStore.getOwn(somchai)).toBeNull();

  const other = await profileStore.save(somchai, { ...draft, name: "Somchai" });
  expect(other.slug).not.toBe(slug);
  expect(await profileStore.getOwn(jane)).toEqual({ ...draft, slug, shared: false });

  await profileStore.removeAccount(somchai);
  expect(await profileStore.getOwn(somchai)).toBeNull();
  expect(await profileStore.getOwn(jane)).toEqual({ ...draft, slug, shared: false });
});

it("removes everything kept about the account, and only that account", async () => {
  const somchai = (await newAccount()).id;
  for (const userId of [jane, somchai]) {
    await db.insert(account).values({ id: userId, userId, accountId: userId, providerId: "google" });
  }
  const { slug } = await profileStore.save(jane, draft);
  await profileStore.setShared(jane, true);
  await profileStore.removeAccount(jane);
  expect(await profileStore.getOwn(jane)).toBeNull();
  expect(await profileStore.getPublic(slug)).toBeNull();
  const left = async (id: string) => [
    await db.$count(user, eq(user.id, id)),
    await db.$count(account, eq(account.userId, id)),
    await db.$count(session, eq(session.userId, id)),
  ];
  expect(await left(jane)).toEqual([0, 0, 0]);
  expect(await left(somchai)).toEqual([1, 1, 1]);
});

it.each(["../secret", "missing", crypto.randomUUID(), `jane-doe-${crypto.randomUUID()}`, "a".repeat(300), "%", "\0"])("finds nothing for the slug %j", async (slug) => {
  expect(await profileStore.getPublic(slug)).toBeNull();
});

it("throws when the database is down, without the user's data in the error", async () => {
  const down = createProfileStore(drizzle("postgres://nobody@127.0.0.1:9/none"));
  const failure: Error = await down.save(jane, draft).then(() => null!, (error) => error);
  expect(failure.message).toContain("ECONNREFUSED");
  expect(JSON.stringify([failure.stack, failure.cause])).not.toContain("jane@example.com");
  await expect(down.getPublic("jane-doe")).rejects.toThrow("ECONNREFUSED");
});
