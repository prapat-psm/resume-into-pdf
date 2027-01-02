import { isJobTitle } from "./job-title";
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
  let name = "";
  let position = "";
  for (const line of text.split("\n").map((line) => line.trim())) {
    if (isHeading(line)) continue;
    const parts = line.split(BESIDE_POSITION).map((part) => part.replace(POSITION_LABEL, ""));
    const at = parts.findIndex((part) => isShortText(part) && isJobTitle(part));
    if (at >= 0) position ||= parts[at];
    // Beside a position only what stands before it can be the name. After it comes a place or a company.
    const candidate = (at < 0 ? line : at > 0 ? parts[0] : "").replace(NAME_LABEL, "");
    if (isShortText(candidate)) name ||= candidate;
  }
  return { name, position };
}

export function parseResume(text: string): ProfileDraft {
  const clean = repairThai(text);
  return {
    ...findNameAndPosition(clean),
    email: clean.match(EMAIL)?.[0] ?? "",
    skills: matchKeywords(clean),
  };
}
