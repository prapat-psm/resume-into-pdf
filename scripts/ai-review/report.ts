export type Finding = { file: string; line: number; problem: string; fix: string };
export type EdgeCase = { scenario: string; expected: string; actual: string; covered_by_test: boolean };
export type RootCause = { cause: string; evidence: string; solution: string };
export type Review = {
  summary: string;
  critical: Finding[];
  must_fix: Finding[];
  nice_to_have: Finding[];
  edge_cases: EdgeCase[];
  root_causes: RootCause[];
};
export type Comment = { author: string; body: string };

/** Reviews 1 to 3 each allow one fix loop. Review 4 means a fourth loop would start, so it explains instead. */
export const LAST_ROUND = 4;
const BOT = "github-actions[bot]";
const MARKER = /^<!-- ai-review round=(\d+) blocking=(\d+) sha=(\w+) -->/;

export function lastReport(comments: Comment[]) {
  // Anyone can comment on a public repo, so only the bot's own markers count.
  return comments.findLast(({ author, body }) => author === BOT && MARKER.test(body));
}

/** The round to run now, or null when a person has to decide. */
export function nextRound(comments: Comment[], sha: string): number | null {
  const match = lastReport(comments)?.body.match(MARKER);
  if (!match) return 1;
  const [round, blocking] = [Number(match[1]), Number(match[2])];
  if (match[3] === sha) return round;
  if (blocking === 0) return 1;
  return round >= LAST_ROUND ? null : round + 1;
}

function cell(text: string): string {
  return text
    .replace(/</g, "&lt;")
    .replace(/\\/g, "\\\\")
    .replace(/[|[\]]/g, "\\$&")
    .replace(/@/g, "@\u200B")
    .replace(/\s+/g, " ")
    .trim();
}

function table(title: string, head: string[], rows: string[][], empty = "ไม่พบ"): string {
  if (rows.length === 0) return `### ${title}\n\n${empty}`;
  const lines = [head, head.map(() => "---"), ...rows].map((row) => `| ${row.join(" | ")} |`);
  return `### ${title}\n\n${lines.join("\n")}`;
}

function findings(title: string, items: Finding[]): string {
  const rows = items.map((item) => [
    // Inside a code span only the pipe and the backtick are special.
    `\`${item.file.replace(/[`\s]/g, "").replace(/\|/g, "\\|")}:${item.line}\``,
    cell(item.problem),
    cell(item.fix),
  ]);
  return table(title, ["จุด", "ปัญหา", "วิธีแก้"], rows);
}

export function renderReport(review: Review, round: number, sha: string): { body: string; blocking: number } {
  const blocking = review.critical.length + review.must_fix.length;
  const stopped = round >= LAST_ROUND && blocking > 0;
  const parts = [
    `<!-- ai-review round=${round} blocking=${blocking} sha=${sha} -->`,
    `## AI review รอบที่ ${round}`,
    cell(review.summary),
  ];
  if (stopped) {
    parts.push(
      "**แก้ครบ 3 loop แล้วยังไม่ผ่าน หยุดแก้ต่อ** ให้คนเลือกแนวทางจากตารางนี้ แล้วรัน workflow `AI review restart` เพื่อเริ่มนับใหม่",
      table(
        "Root cause",
        ["ต้นเหตุ", "หลักฐาน", "Solution idea"],
        review.root_causes.map((item) => [cell(item.cause), cell(item.evidence), cell(item.solution)]),
        "AI ไม่ได้วิเคราะห์ root cause ให้คนดูตารางด้านล่างแทน",
      ),
    );
  }
  parts.push(
    findings("Critical", review.critical),
    findings("Must fix", review.must_fix),
    findings("Nice to have", review.nice_to_have),
    table(
      "Edge cases",
      ["สถานการณ์", "ควรเป็น", "ตอนนี้", "มี test"],
      review.edge_cases.map((item) => [
        cell(item.scenario),
        cell(item.expected),
        cell(item.actual),
        item.covered_by_test ? "มี" : "ไม่มี",
      ]),
    ),
  );
  return { body: parts.join("\n\n"), blocking };
}

/** A person chose a way forward: the next commit is reviewed as round 1. */
export function restartComment(): string {
  return "<!-- ai-review round=0 blocking=0 sha=restart -->\nเริ่มนับรอบ AI review ใหม่ commit ถัดไปคือรอบที่ 1";
}
