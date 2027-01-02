import { isClearJobTitle, isJobTitle, isTitleWord, splitNameFromTitle } from "./job-title";
import { matchKeywords } from "./keywords";
import { repairThai } from "./thai";

export type ProfileDraft = { name: string; position: string; email: string; skills: string[] };

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;
const HEADINGS = new Set([
  "resume", "résumé", "curriculum vitae", "cv", "contact", "contact information", "personal information",
  "personal details", "profile", "about me", "summary", "skills", "experience", "experiences", "work experience", "education",
  "name", "full name", "position", "job title",
  "professional experience", "work history", "employment history",
  "เรซูเม่", "ประวัติส่วนตัว", "ประวัติย่อ", "ข้อมูลส่วนตัว", "ข้อมูลติดต่อ", "ติดต่อ", "โปรไฟล์", "เกี่ยวกับฉัน",
  "ทักษะ", "ประสบการณ์", "ประสบการณ์ทำงาน", "ประสบการณ์การทำงาน", "ประวัติการทำงาน", "การศึกษา", "ประวัติการศึกษา",
  "ชื่อ", "ชื่อ-สกุล", "ชื่อ-นามสกุล", "ตำแหน่ง", "ตำแหน่งงาน",
]);
const NAME_LABEL = /^(?:ชื่อ(?:\s*-\s*(?:นาม)?สกุล)?|full name|name)(?:\s*:\s*|\s+)/i;

const POSITION_LABEL = /^(?:position|job title|title|ตำแหน่ง(?:งาน)?)(?:\s*:\s*|\s+)/i;
// A comma is left out, because it is how a place looks: "Chiang Mai, Thailand".
const LIKE_NAME = /^[\p{L}\p{M}.'’-]+(?: [\p{L}\p{M}.'’-]+){1,3}$/u;
// A nickname or a degree: "Jane Doe (Jay)", "Jane Doe, MBA".
const AFTER_NAME = /\(.*\)|,\s*(?:MBA|Ph\.?D|PMP|CPA|M\.?Sc|B\.?Sc)\b.*/i;
const BESIDE_POSITION = /\s*[|•·–—,]\s*|\s+-\s+/;

function isHeading(line: string): boolean {
  // "Curriculum Vitae (CV)" and "Skills:" are headings too.
  return HEADINGS.has(line.toLowerCase().replace(/\(.*\)|:/g, "").trim());
}

function looksLikeName(line: string): boolean {
  return NAME_LABEL.test(line) || LIKE_NAME.test(line.replace(AFTER_NAME, "").split(/[|•·–—]/)[0].trim());
}

function isShortText(text: string): boolean {
  return text !== "" && text.length <= 80 && !/[\d@_]/.test(text);
}

/** The name is the first line that is not something else. The position can be above, below or beside it. */
function findNameAndPosition(text: string, email: string): Pick<ProfileDraft, "name" | "position"> {
  const names: string[] = [];
  const titles: string[] = [];
  const afterTitle: string[] = [];
  let titleOrName = ""; // "Paul Nurse" or "Blockchain Developer"
  let lineBelow: string | undefined;
  for (const line of text.split("\n").map((line) => line.trim())) {
    if (!line || isHeading(line)) continue;
    const named = NAME_LABEL.test(line);
    const parts = line.split(BESIDE_POSITION).map((part) => part.replace(POSITION_LABEL, ""));
    const at = parts.findIndex((part, index) => !(named && index === 0) && isShortText(part) && isJobTitle(part));
    if (titleOrName) lineBelow ??= at < 0 ? line : "";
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

  // An email often holds the name. Without that hint, the line below tells: a title stands above a name.
  const user = email.split("@")[0].toLowerCase();
  const inEmail = (line: string) =>
    line.toLowerCase().split(/\P{L}+/u).some((word) => word.length > 2 && !isTitleWord(word) && user.includes(word));
  if (titleOrName && (inEmail(titleOrName) || (!looksLikeName(lineBelow ?? "") && !names.filter(isShortText).some(inEmail)))) {
    return { name: titleOrName, position: titles.find(isClearJobTitle) ?? "" };
  }
  return { name: [...names, ...afterTitle].find(isShortText) ?? "", position: titles[0] ?? "" };
}

export function parseResume(text: string): ProfileDraft {
  const clean = repairThai(text);
  const email = clean.match(EMAIL)?.[0] ?? "";
  return {
    ...findNameAndPosition(clean, email),
    email,
    skills: matchKeywords(clean),
  };
}
