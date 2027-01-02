import { isClearJobTitle, isJobTitle, splitNameFromTitle } from "./job-title";
import { matchKeywords } from "./keywords";
import { repairThai } from "./thai";

export type ProfileDraft = { name: string; position: string; email: string; skills: string[] };

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;
const HEADINGS = new Set([
  "resume", "résumé", "curriculum vitae", "cv", "contact", "contact information", "personal information",
  "personal details", "profile", "about me", "summary", "skills", "experience", "work experience", "education",
  "name", "full name",
  "เรซูเม่", "ประวัติส่วนตัว", "ประวัติย่อ", "ข้อมูลส่วนตัว", "ข้อมูลติดต่อ", "ติดต่อ", "โปรไฟล์", "เกี่ยวกับฉัน",
  "ทักษะ", "ประสบการณ์", "ประสบการณ์ทำงาน", "ประวัติการทำงาน", "การศึกษา", "ประวัติการศึกษา",
  "ชื่อ", "ชื่อ-สกุล", "ชื่อ-นามสกุล",
]);
const NAME_LABEL = /^(?:ชื่อ(?:\s*-\s*(?:นาม)?สกุล)?|full name|name)(?:\s*:\s*|\s+)/i;

const POSITION_LABEL = /^(?:position|job title|title|ตำแหน่ง(?:งาน)?)\s*:?\s+/i;
const BESIDE_POSITION = /\s*[|•·–—,]\s*|\s+-\s+/;

function isHeading(line: string): boolean {
  // "Curriculum Vitae (CV)" and "Skills:" are headings too.
  return HEADINGS.has(line.toLowerCase().replace(/\(.*\)|:/g, "").trim());
}

function isShortText(text: string): boolean {
  return text !== "" && text.length <= 80 && !/[\d@_]/.test(text);
}

/** The name is the first line that is not something else. The position can be above, below or beside it. */
function findNameAndPosition(text: string): Pick<ProfileDraft, "name" | "position"> {
  const names: string[] = [];
  const titles: string[] = [];
  const afterTitle: string[] = [];
  let titleOrName = "";
  for (const line of text.split("\n").map((line) => line.trim())) {
    if (isHeading(line)) continue;
    const named = NAME_LABEL.test(line);
    const parts = line.split(BESIDE_POSITION).map((part) => part.replace(POSITION_LABEL, ""));
    const at = parts.findIndex((part, index) => !(named && index === 0) && isShortText(part) && isJobTitle(part));
    if (at < 0) {
      names.push(line.replace(NAME_LABEL, ""));
      continue;
    }
    const { name, title } = splitNameFromTitle(parts[at]);
    if (names.filter(isShortText).length + titles.length === 0 && at === 0 && !isClearJobTitle(title)) titleOrName = title;
    titles.push(title);
    names.push(at > 0 ? parts[0].replace(NAME_LABEL, "") : name);
    // A place or a company often stands after a title, so this is the last resort.
    afterTitle.push(...parts.slice(at + 1));
  }

  const clearTitle = titles.find(isClearJobTitle);
  if (titleOrName && clearTitle) return { name: titleOrName, position: clearTitle };
  return { name: [...names, ...afterTitle].find(isShortText) ?? "", position: titles[0] ?? "" };
}

export function parseResume(text: string): ProfileDraft {
  const clean = repairThai(text);
  return {
    ...findNameAndPosition(clean),
    email: clean.match(EMAIL)?.[0] ?? "",
    skills: matchKeywords(clean),
  };
}
