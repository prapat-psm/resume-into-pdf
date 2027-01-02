import { eq } from "drizzle-orm";
import { db } from "./db";
import { safeDatabaseError } from "./db/error";
import { profile, user } from "./db/schema";
import type { ProfileDraft } from "./parse";

export type Profile = ProfileDraft & { slug: string };
export type PublicProfile = Pick<Profile, "name" | "position" | "skills">;

const toWords = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// The uuid is random, so nobody can find profiles by trying every link.
function toSlug(name: string, position: string): string {
  return [toWords(name) || "user", toWords(position), crypto.randomUUID()].filter(Boolean).join("-");
}

async function run<T>(query: PromiseLike<T>): Promise<T> {
  try {
    return await query;
  } catch (error) {
    throw safeDatabaseError(error);
  }
}

/**
 * The only place that reads and writes profiles. Nothing in the database checks who is asking, so everything
 * except getPublic takes the owner first, and the owner must come from getUserId.
 */
export function createProfileStore(database: Pick<typeof db, "select" | "insert" | "delete">) {
  return {
    /** One profile per account: saving again replaces it and keeps its link. */
    async save(ownerId: string, { name, position, email, skills }: ProfileDraft): Promise<{ slug: string }> {
      const fields = { name, position, email, skills, updatedAt: new Date() };
      const [saved] = await run(
        database
          .insert(profile)
          .values({ ownerId, slug: toSlug(name, position), ...fields })
          .onConflictDoUpdate({ target: profile.ownerId, set: fields })
          .returning({ slug: profile.slug }),
      );
      return saved;
    },

    async getOwn(ownerId: string): Promise<Profile | null> {
      const [own] = await run(
        database
          .select({
            name: profile.name,
            position: profile.position,
            email: profile.email,
            skills: profile.skills,
            slug: profile.slug,
          })
          .from(profile)
          .where(eq(profile.ownerId, ownerId)),
      );
      return own ?? null;
    },

    /** Removes the person, not only the profile: the database then removes all that belongs to them. */
    async removeAccount(ownerId: string): Promise<void> {
      await run(database.delete(user).where(eq(user.id, ownerId)));
    },

    /** For anyone with the link, so it never selects the email. */
    async getPublic(slug: string): Promise<PublicProfile | null> {
      if (!/^[a-z0-9-]+$/.test(slug)) return null;
      const [found] = await run(
        database
          .select({ name: profile.name, position: profile.position, skills: profile.skills })
          .from(profile)
          .where(eq(profile.slug, slug)),
      );
      return found ?? null;
    },
  };
}

export const profileStore = createProfileStore(db);
