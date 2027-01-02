import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getUser } from "@/lib/auth";
import { keywordLabel } from "@/lib/keyword-label";
import { groupByCategory } from "@/lib/keywords";
import { isLinkTo, profileStore } from "@/lib/profile-store";
import { ShareBar } from "./share-bar";

// The metadata and the page ask for the same profile in one request.
const findProfile = cache(async (slug: string) => {
  const user = await getUser();
  const own = user && (await profileStore.getOwn(user.id));
  // The email stays behind: this page also draws the profile for visitors.
  if (own && isLinkTo(own.slug, slug)) {
    return { name: own.name, position: own.position, skills: own.skills, slug: own.slug, owner: { id: user.id, shared: own.shared } };
  }
  const shared = await profileStore.getPublic(slug);
  return shared && { ...shared, owner: null };
});

async function loadProfile(params: PageProps<"/u/[slug]">["params"]) {
  const profile = await findProfile((await params).slug);
  if (!profile) notFound(); // the same answer for a private profile and for one that does not exist
  return profile;
}

export async function generateMetadata({ params }: PageProps<"/u/[slug]">): Promise<Metadata> {
  // A profile is shared by its link, not found through search.
  return { title: (await loadProfile(params)).name, robots: { index: false } };
}

export default async function ProfilePage({ params }: PageProps<"/u/[slug]">) {
  const { name, position, skills, slug, owner } = await loadProfile(params);
  if (slug !== (await params).slug) redirect(`/u/${slug}`); // the name or the position changed

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 md:py-20">
      {owner && <ShareBar accountId={owner.id} shared={owner.shared} />}
      <article className="rounded-md border bg-card px-6 py-10 md:px-14 md:py-16">
        <h1 className="text-4xl leading-tight font-semibold break-words md:text-6xl md:leading-tight">{name}</h1>
        {position && <p className="mt-3 text-xl break-words text-muted-foreground">{position}</p>}
        {skills.length === 0 && <p className="mt-6 text-muted-foreground">ยังไม่ได้ระบุทักษะ</p>}
        <dl className="mt-12 grid gap-8">
          {groupByCategory(skills).map(({ id, label, keywords }) => (
            <div key={id} className="grid gap-2 border-t pt-5 md:grid-cols-[12rem_1fr]">
              <dt>
                <span className="font-medium">{label.th}</span>
                <span className="block text-sm text-muted-foreground">{label.en}</span>
              </dt>
              <dd>
                <ul className="flex flex-wrap gap-x-7 gap-y-3">
                  {keywords.map((keyword) => {
                    const { main, other } = keywordLabel(keyword);
                    return (
                      <li key={keyword.en}>
                        <span className="marked text-xl font-medium">{main}</span>
                        <span className="block px-1 text-sm text-muted-foreground">{other}</span>
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </article>
    </main>
  );
}
