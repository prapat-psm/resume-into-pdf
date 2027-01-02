import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import { newAccount } from "@/test/accounts";
import { db } from ".";
import { profile, user } from "./schema";

let ownerId: string;
beforeEach(async () => {
  ownerId = (await newAccount()).id;
});

const save = (change: Partial<typeof profile.$inferInsert> = {}) =>
  db.insert(profile).values({
    ownerId,
    slug: `jane-${crypto.randomUUID()}`,
    name: "Jane",
    email: "jane@example.com",
    skills: ["React"],
    ...change,
  });
const code = (value: string) => ({ cause: expect.objectContaining({ code: value }) });

it.each([
  ["an empty name", { name: "" }],
  ["a name over 80 characters", { name: "ก".repeat(81) }],
  ["a position over 80 characters", { position: "a".repeat(81) }],
  ["an email over 254 characters", { email: "a".repeat(255) }],
  ["more than 100 skills", { skills: Array(101).fill("React") }],
])("refuses %s", async (_, change) => {
  await expect(save(change)).rejects.toMatchObject(code("23514"));
});

it("allows one profile per account", async () => {
  await save();
  await expect(save()).rejects.toMatchObject(code("23505"));
});

it("removes the profile with its account", async () => {
  await save();
  await db.delete(user).where(eq(user.id, ownerId));
  expect(await db.select().from(profile).where(eq(profile.ownerId, ownerId))).toEqual([]);
});
