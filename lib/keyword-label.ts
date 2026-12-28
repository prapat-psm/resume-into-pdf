import type { Keyword } from "./keywords";

/** Thai resumes keep technology names in English, so only the other categories lead with Thai. */
export function keywordLabel({ en, th, category }: Keyword): { main: string; other: string } {
  return category === "work" || category === "design" ? { main: th, other: en } : { main: en, other: th };
}
