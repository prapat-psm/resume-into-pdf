const JOBS =
  "developer programmer engineer architect designer tester analyst scientist administrator manager director " +
  "supervisor lead coordinator consultant specialist executive officer assistant accountant recruiter marketer " +
  "writer teacher nurse secretary intern";
const BEFORE_JOBS =
  "senior sr junior jr middle principal staff chief head associate frontend backend fullstack front back full end stack " +
  "software hardware web mobile android ios app application cloud devops platform network system systems security " +
  "database data machine learning ai ui ux product project program graphic visual creative digital marketing " +
  "content sales account business customer service support operations human resources hr finance quality " +
  "assurance qa test research and of python java javascript typescript react node php ruby golang net game";
// Thai names can start with นัก too, so the jobs are spelled out.
const THAI_JOB =
  /^(?:นัก(?:พัฒนา|ออกแบบ|วิเคราะห์|การตลาด|บัญชี|เขียน|วิจัย|วิทยาศาสตร์)|วิศวกร|โปรแกรมเมอร์|ดีไซเนอร์|สถาปนิก|ผู้จัดการ|ผู้ช่วย|ผู้อำนวยการ|ผู้ประสานงาน|ผู้เชี่ยวชาญ|ผู้ดูแลระบบ|หัวหน้า|พนักงาน|เจ้าหน้าที่|ที่ปรึกษา|เลขานุการ)/;

const SENTENCE = /\b(?:i|am|is|are|was|by|to|my|with|who)\b/i;
// "An employee who is ..." ที่ alone is no sign, because it is inside many words.
const THAI_SENTENCE = /(?<!หน้า|พื้น|สถาน)ที่(?:ขยัน|พร้อม|มี|เป็น|ต้องการ|สามารถ|ชอบ|รัก(?!ษา)|สนใจ)/;
const JOB = new RegExp(`\\b(?:${JOBS.replaceAll(" ", "|")})\\b`, "i");
const TITLE_WORDS = `${BEFORE_JOBS} ${JOBS}`.split(" ");
// Longest first, so "frontend" is not read as "front end".
const TITLE_WORD = new RegExp(TITLE_WORDS.toSorted((a, b) => b.length - a.length).join("|"), "gi");

/** Says whether a short text names a job. A sentence can name one as well, so it may not be long. */
export function isJobTitle(text: string): boolean {
  if (THAI_JOB.test(text)) return !THAI_SENTENCE.test(text);
  return JOB.test(text) && !SENTENCE.test(text) && text.split(/\s+/).length <= 6;
}

/** Reads "UX/UI", "Full-Stack" and "Sr." as well. */
export function isTitleWord(word: string): boolean {
  return word.toLowerCase().replace(/\.$/, "").split(/[-/]/).every((part) => TITLE_WORDS.includes(part));
}

/** "Paul Nurse" can be a person. A title made only of known words, or a Thai one, cannot. */
export function isClearJobTitle(text: string): boolean {
  return THAI_JOB.test(text) || text.split(/\s+/).every(isTitleWord);
}

/** Cuts "Jane Doe Software Engineer" in two. Needs two words on each side, so "Mary Ann Nurse" stays a name. */
export function splitNameFromTitle(text: string): { name: string; title: string } {
  const words = text.split(/\s+/);
  const start = words.findLastIndex((word) => !isTitleWord(word)) + 1;
  return start >= 2 && words.length - start >= 2
    ? { name: words.slice(0, start).join(" "), title: words.slice(start).join(" ") }
    : { name: "", title: text };
}

/** Puts the spaces back in "SENIORDEVELOPER". Text with a word that is not in the lists stays as it is. */
export function splitJobTitle(text: string): string {
  const words = text.match(TITLE_WORD) ?? [];
  return words.join("") === text ? words.join(" ") : text;
}
