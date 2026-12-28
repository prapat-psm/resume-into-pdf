import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ProfileDraft } from "./parse";

export type Profile = ProfileDraft & { slug: string };

function toSlug(name: string): string {
  const words = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${words || "user"}-${randomBytes(3).toString("hex")}`;
}

/** Swap this for a database later: the rest of the app only knows create and get. */
export function createProfileStore(dir: string) {
  return {
    async create(draft: ProfileDraft): Promise<Profile> {
      const profile = { ...draft, slug: toSlug(draft.name) };
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${profile.slug}.json`), JSON.stringify(profile), { flag: "wx" });
      return profile;
    },

    async get(slug: string): Promise<Profile | null> {
      if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
      try {
        return JSON.parse(await readFile(join(dir, `${slug}.json`), "utf8"));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
  };
}

export const profileStore = createProfileStore(process.env.PROFILE_DIR ?? ".data/profiles");
