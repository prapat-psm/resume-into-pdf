import { matchKeywords } from "./keywords";
import { repairThai } from "./thai";

export type ProfileDraft = { name: string; email: string; skills: string[] };

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;
const TITLE = /^(resume|résumé|curriculum vitae|cv|เรซูเม่|ประวัติส่วนตัว|ประวัติย่อ)$/i;
const NAME_LABEL = /^(ชื่อ(\s*-\s*(นาม)?สกุล)?|full name|name)\s*:\s*/i;

function findName(text: string): string {
  const lines = text.split("\n").map((line) => line.trim().replace(NAME_LABEL, ""));
  return lines.find((line) => line && line.length <= 80 && !TITLE.test(line) && !/[\d@_]/.test(line)) ?? "";
}

export function parseResume(text: string): ProfileDraft {
  const clean = repairThai(text);
  return {
    name: findName(clean),
    email: clean.match(EMAIL)?.[0] ?? "",
    skills: matchKeywords(clean),
  };
}
