import { matchKeywords } from "./keywords";
import { repairThai } from "./thai";

export type ProfileDraft = { name: string; email: string; skills: string[] };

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

function isHeading(line: string): boolean {
  // "Curriculum Vitae (CV)" and "Skills:" are headings too.
  return HEADINGS.has(line.toLowerCase().replace(/\(.*\)|:/g, "").trim());
}

function findName(text: string): string {
  return (
    text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => !isHeading(line))
      .map((line) => line.replace(NAME_LABEL, ""))
      .find((line) => line && line.length <= 80 && !/[\d@_]/.test(line)) ?? ""
  );
}

export function parseResume(text: string): ProfileDraft {
  const clean = repairThai(text);
  return {
    name: findName(clean),
    email: clean.match(EMAIL)?.[0] ?? "",
    skills: matchKeywords(clean),
  };
}
