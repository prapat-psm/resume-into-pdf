import { foldThai } from "./thai";

export const CATEGORIES = {
  language: { th: "ภาษาโปรแกรม", en: "Languages" },
  web: { th: "เว็บและแอป", en: "Web and app" },
  data: { th: "ข้อมูลและระบบ", en: "Data and systems" },
  design: { th: "งานออกแบบ", en: "Design" },
  work: { th: "ทักษะการทำงาน", en: "Ways of working" },
} as const;

export type Keyword = {
  /** Canonical name. This is what gets saved. */
  en: string;
  th: string;
  category: keyof typeof CATEGORIES;
  /** Every spelling to look for, Thai and English. Tone marks do not matter. */
  aliases: string[];
};

export const KEYWORDS: Keyword[] = [
  { en: "React", th: "รีแอกต์", category: "web", aliases: ["react", "reactjs", "react.js", "รีแอกต์", "รีแอ็กต์"] },
  { en: "React Native", th: "รีแอกต์เนทีฟ", category: "web", aliases: ["react native", "รีแอกต์เนทีฟ"] },
  { en: "Next.js", th: "เน็กซ์เจเอส", category: "web", aliases: ["next.js", "nextjs", "next js", "เน็กซ์เจเอส"] },
  { en: "Vue.js", th: "วิวเจเอส", category: "web", aliases: ["vue", "vuejs", "vue.js", "vue2", "vue3", "วิวเจเอส"] },
  { en: "Angular", th: "แองกูลาร์", category: "web", aliases: ["angular", "angularjs", "แองกูลาร์"] },
  { en: "TypeScript", th: "ไทป์สคริปต์", category: "language", aliases: ["typescript", "ไทป์สคริปต์", "ไทป์สคริปท์"] },
  { en: "JavaScript", th: "จาวาสคริปต์", category: "language", aliases: ["javascript", "java script", "จาวาสคริปต์", "จาวาสคริปท์"] },
  { en: "Java", th: "จาวา", category: "language", aliases: ["java", "จาวา"] },
  { en: "Python", th: "ไพทอน", category: "language", aliases: ["python", "ไพทอน", "ไพธอน"] },
  { en: "PHP", th: "พีเอชพี", category: "language", aliases: ["php", "พีเอชพี"] },
  { en: "Go", th: "ภาษาโก", category: "language", aliases: ["golang", "ภาษาโก"] },
  { en: "Node.js", th: "โหนดเจเอส", category: "web", aliases: ["node.js", "nodejs", "node js", "โหนดเจเอส"] },
  { en: "HTML", th: "เอชทีเอ็มแอล", category: "web", aliases: ["html", "html5", "เอชทีเอ็มแอล"] },
  { en: "CSS", th: "ซีเอสเอส", category: "web", aliases: ["css", "css3", "ซีเอสเอส"] },
  { en: "Tailwind CSS", th: "เทลวินด์", category: "web", aliases: ["tailwind", "tailwindcss", "tailwind css", "เทลวินด์"] },
  { en: "Vitest", th: "ไวเทสต์", category: "web", aliases: ["vitest", "ไวเทสต์"] },
  { en: "Supabase", th: "ซูปาเบส", category: "data", aliases: ["supabase", "ซูปาเบส"] },
  { en: "PostgreSQL", th: "โพสต์เกรส", category: "data", aliases: ["postgresql", "postgres", "โพสต์เกรส"] },
  { en: "MySQL", th: "มายเอสคิวแอล", category: "data", aliases: ["mysql", "มายเอสคิวแอล"] },
  { en: "Docker", th: "ด็อกเกอร์", category: "data", aliases: ["docker", "ด็อกเกอร์"] },
  { en: "Git", th: "กิต", category: "data", aliases: ["git", "github", "gitlab", "กิตฮับ"] },
  { en: "Data Analysis", th: "การวิเคราะห์ข้อมูล", category: "data", aliases: ["data analysis", "data analytics", "วิเคราะห์ข้อมูล"] },
  { en: "Microsoft Excel", th: "เอ็กเซล", category: "data", aliases: ["microsoft excel", "ms excel", "excel", "เอ็กเซล"] },
  { en: "Figma", th: "ฟิกมา", category: "design", aliases: ["figma", "ฟิกมา"] },
  { en: "UX/UI Design", th: "การออกแบบ UX/UI", category: "design", aliases: ["ux/ui", "ui/ux", "ux design", "ui design", "ux designer", "ui designer", "ออกแบบประสบการณ์ผู้ใช้"] },
  { en: "Graphic Design", th: "กราฟิกดีไซน์", category: "design", aliases: ["graphic design", "กราฟิกดีไซน์", "ออกแบบกราฟิก"] },
  { en: "Communication", th: "การสื่อสาร", category: "work", aliases: ["communication", "communication skills", "การสื่อสาร"] },
  { en: "Teamwork", th: "การทำงานเป็นทีม", category: "work", aliases: ["teamwork", "team player", "ทำงานเป็นทีม", "ทำงานร่วมกับผู้อื่น"] },
  { en: "Leadership", th: "ภาวะผู้นำ", category: "work", aliases: ["leadership", "ภาวะผู้นำ", "ความเป็นผู้นำ"] },
  { en: "Problem Solving", th: "การแก้ปัญหา", category: "work", aliases: ["problem solving", "problem-solving", "แก้ปัญหา", "แก้ไขปัญหา"] },
  { en: "Project Management", th: "การบริหารโครงการ", category: "work", aliases: ["project management", "บริหารโครงการ", "จัดการโครงการ"] },
  { en: "Customer Service", th: "การบริการลูกค้า", category: "work", aliases: ["customer service", "บริการลูกค้า"] },
  { en: "Sales", th: "การขาย", category: "work", aliases: ["sales", "การขาย", "งานขาย", "ฝ่ายขาย", "พนักงานขาย"] },
  { en: "Marketing", th: "การตลาด", category: "work", aliases: ["marketing", "การตลาด"] },
  { en: "Accounting", th: "การบัญชี", category: "work", aliases: ["accounting", "การบัญชี", "ทำบัญชี"] },
];

function toPattern(alias: string): RegExp {
  const body = foldThai(alias)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/ /g, "\\s+");
  // Thai is written without spaces, so only Latin words have a boundary to check.
  return new RegExp(/[ก-๙]/.test(alias) ? body : `(?<![A-Za-z0-9])${body}(?![A-Za-z0-9])`, "gi");
}

// Longest first, across all keywords, so "React Native" is taken before "React".
const PATTERNS = KEYWORDS.flatMap(({ en, aliases }) =>
  aliases.map((alias) => ({ en, length: foldThai(alias).length, pattern: toPattern(alias) })),
).sort((a, b) => b.length - a.length);

// "github.com/jane" says nothing about Git, and "sales@example.com" nothing about sales.
const LINKS = /https?:\/\/\S+|\S+@\S+|\b(?:[a-z0-9-]+\.)+(?:com|io|dev|net|org|co|me|th)\b(?:\/\S*)?/gi;

/** Canonical names found in the text, without duplicates, in dictionary order. */
export function matchKeywords(text: string): string[] {
  const found = new Set<string>();
  let rest = foldThai(text).replace(LINKS, " ");
  for (const { en, pattern } of PATTERNS) {
    const next = rest.replace(pattern, " ");
    if (next !== rest) found.add(en);
    rest = next;
  }
  return KEYWORDS.filter(({ en }) => found.has(en)).map(({ en }) => en);
}

export function groupByCategory(skills: string[]) {
  return Object.entries(CATEGORIES)
    .map(([id, label]) => ({
      id,
      label,
      keywords: KEYWORDS.filter(({ en, category }) => category === id && skills.includes(en)),
    }))
    .filter(({ keywords }) => keywords.length > 0);
}
