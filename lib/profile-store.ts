import { and, eq, like, type SQL, sql } from "drizzle-orm";
import { db } from "./db";
import { safeDatabaseError } from "./db/error";
import { profile, user } from "./db/schema";
import type { ProfileDraft } from "./parse";

export type Profile = ProfileDraft & { slug: string; shared: boolean };
export type PublicProfile = Pick<Profile, "name" | "position" | "skills" | "slug">;

const toWords = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const toLinkWords = (name: string, position: string) =>
  [toWords(name) || "user", toWords(position)].filter(Boolean).join("-");

// The uuid is random, so nobody can find profiles by trying every link.
const UUID_AT_END = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

/** False for a link from before the uuid: nothing in it stays the same after the next save. */
export const oldLinkWillRedirect = (slug: string) => new RegExp(UUID_AT_END).test(slug);

/** True when a link leads to the profile whose link is now `current`, also with the words of an earlier name. */
export function isLinkTo(current: string, link: string): boolean {
  const uuid = current.match(UUID_AT_END)?.[0];
  return link === current || (uuid !== undefined && link.endsWith(`-${uuid}`));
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
export function createProfileStore(database: Pick<typeof db, "select" | "insert" | "update" | "delete">) {
  return {
    /** One profile per account: saving again replaces it. The words in the link change, the uuid and shared stay. */
    async save(ownerId: string, { name, position, email, skills }: ProfileDraft): Promise<{ slug: string }> {
      const fields = { name, position, email, skills, updatedAt: new Date() };
      const words = toLinkWords(name, position);
      const uuid = crypto.randomUUID();
      // Links from before the uuid have none to keep.
      const slug = sql`${`${words}-`}::text || coalesce(substring(${profile.slug} from ${UUID_AT_END}), ${uuid})`;
      const [saved] = await run(
        database
          .insert(profile)
          .values({ ownerId, slug: `${words}-${uuid}`, ...fields })
          .onConflictDoUpdate({ target: profile.ownerId, set: { ...fields, slug } })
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
            shared: profile.shared,
          })
          .from(profile)
          .where(eq(profile.ownerId, ownerId)),
      );
      return own ?? null;
    },

    async setShared(ownerId: string, shared: boolean): Promise<void> {
      await run(database.update(profile).set({ shared }).where(eq(profile.ownerId, ownerId)));
    },

    /** Removes the person, not only the profile: the database then removes all that belongs to them. */
    async removeAccount(ownerId: string): Promise<void> {
      await run(database.delete(user).where(eq(user.id, ownerId)));
    },

    /**
     * For anyone with the link, so it finds only shared profiles and never selects the email. The uuid decides, so a link with the words of an
     * earlier name still works, and the slug in the answer is the current one.
     */
    async getPublic(slug: string): Promise<PublicProfile | null> {
      if (!/^[a-z0-9-]+$/.test(slug)) return null;
      const find = (where: SQL) =>
        run(
          database
            .select({ name: profile.name, position: profile.position, skills: profile.skills, slug: profile.slug })
            .from(profile)
            .where(and(eq(profile.shared, true), where)),
        );
      const [found] = await find(eq(profile.slug, slug));
      if (found) return found;
      const uuid = slug.match(UUID_AT_END)?.[0];
      return (uuid && (await find(like(profile.slug, `%-${uuid}`)))[0]) || null;
    },
  };
}

export const profileStore = createProfileStore(db);
