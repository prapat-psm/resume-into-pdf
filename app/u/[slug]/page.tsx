import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { keywordLabel } from "@/lib/keyword-label";
import { groupByCategory } from "@/lib/keywords";
import { profileStore } from "@/lib/profile-store";

// The metadata and the page ask for the same profile in one request.
const getPublic = cache(profileStore.getPublic);

async function loadProfile(params: PageProps<"/u/[slug]">["params"]) {
  const profile = await getPublic((await params).slug);
  if (!profile) notFound();
  return profile;
}

export async function generateMetadata({ params }: PageProps<"/u/[slug]">): Promise<Metadata> {
  // A profile is shared by its link, not found through search.
  return { title: (await loadProfile(params)).name, robots: { index: false } };
}

export default async function ProfilePage({ params }: PageProps<"/u/[slug]">) {
  // getPublic gives out only the name, the position, the skills and the link, never the email.
  const { name, position, skills, slug } = await loadProfile(params);
  if (slug !== (await params).slug) redirect(`/u/${slug}`); // the name or the position changed

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 md:py-20">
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
