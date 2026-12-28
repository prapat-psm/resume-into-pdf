// Called by .github/workflows/ai-review.yml. Node runs this TypeScript file as it is.
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { lastReport, nextRound, renderReport, restartComment, type Comment } from "./report.ts";

const { REPO, PR, SHA, REVIEW, ROUND, GITHUB_OUTPUT } = process.env as Record<string, string>;
const DIR = ".ai-review";

function readComments(): Comment[] {
  const lines = execFileSync(
    "gh",
    ["api", "--paginate", `repos/${REPO}/issues/${PR}/comments?per_page=100`, "--jq", ".[] | {author: .user.login, body}"],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  return lines.split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

function prepare() {
  const comments = readComments();
  const round = nextRound(comments, SHA);
  if (round === null) {
    console.log("::error::แก้ครบ 3 loop แล้ว อ่าน root cause ในคอมเมนต์ล่าสุด แล้วรัน workflow AI review restart เพื่อเริ่มใหม่");
    process.exit(1);
  }
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/previous.md`, (round > 1 && lastReport(comments)?.body) || "ไม่มีรายงานก่อนหน้า");
  const schema = JSON.stringify(JSON.parse(readFileSync(".github/ai-review/schema.json", "utf8")));
  appendFileSync(GITHUB_OUTPUT, `round=${round}\nschema=${schema}\n`);
}

function comment(body: string) {
  execFileSync("gh", ["pr", "comment", PR, "--repo", REPO, "--body-file", "-"], {
    input: body,
    stdio: ["pipe", "inherit", "inherit"],
  });
}

function publish() {
  if (!REVIEW) {
    console.log("::error::Claude ไม่ได้ส่งผล review กลับมา ดู log ของขั้นก่อนหน้า");
    process.exit(1);
  }
  const { body, blocking } = renderReport(JSON.parse(REVIEW), Number(ROUND), SHA);
  comment(body);
  if (blocking > 0) {
    console.log(`::error::มี critical และ must fix รวม ${blocking} จุด`);
    process.exit(1);
  }
}

const commands: Record<string, () => void> = { prepare, publish, restart: () => comment(restartComment()) };
commands[process.argv[2]]();
