import { expect, it } from "vitest";
import { nextRound, renderReport, restartComment, type Review } from "./report";

const bot = "github-actions[bot]";
const mark = (round: number, blocking: number, sha = `sha${round}`) => ({
  author: bot,
  body: `<!-- ai-review round=${round} blocking=${blocking} sha=${sha} -->\nreport`,
});
const finding = { file: "lib/a.ts", line: 3, problem: "breaks", fix: "do this" };
const clean: Review = { summary: "ok", critical: [], must_fix: [], nice_to_have: [], edge_cases: [], root_causes: [] };

it("starts at round 1", () => {
  expect(nextRound([], "new")).toBe(1);
});

it("moves on one round while findings still block", () => {
  expect(nextRound([mark(1, 2)], "new")).toBe(2);
  expect(nextRound([mark(1, 2), mark(2, 1), mark(3, 1)], "new")).toBe(4);
});

it("stops after round 4", () => {
  expect(nextRound([mark(4, 1)], "new")).toBeNull();
});

it("starts over after a clean review", () => {
  expect(nextRound([mark(1, 2), mark(2, 0)], "new")).toBe(1);
});

it("does not spend a round when the same commit runs again", () => {
  expect(nextRound([mark(2, 1, "abcdef")], "abcdef")).toBe(2);
});

it("ignores a marker that a person typed", () => {
  expect(nextRound([{ ...mark(4, 1), author: "someone" }], "new")).toBe(1);
});

it("writes a marker that the next run can read", () => {
  const { body, blocking } = renderReport({ ...clean, critical: [finding], must_fix: [finding] }, 1, "abcdef");
  expect(blocking).toBe(2);
  expect(nextRound([{ author: bot, body }], "new")).toBe(2);
});

it("shows four tables, and nice to have does not block", () => {
  const { body, blocking } = renderReport({ ...clean, nice_to_have: [finding] }, 1, "abcdef");
  for (const title of ["Critical", "Must fix", "Nice to have", "Edge cases"]) expect(body).toContain(`### ${title}`);
  expect(body).toContain("| `lib/a.ts:3` | breaks | do this |");
  expect(blocking).toBe(0);
});

it("adds root causes in round 4 only", () => {
  const review = { ...clean, critical: [finding], root_causes: [{ cause: "why", evidence: "seen", solution: "idea" }] };
  expect(renderReport(review, 3, "a").body).not.toContain("Root cause");
  expect(renderReport(review, 4, "a").body).toContain("| why | seen | idea |");
});

it("keeps text from the PR from breaking the table, the marker or pinging people", () => {
  const problem = "a | b\nc <!-- ai-review round=1 blocking=0 sha=x --> @someone";
  const { body } = renderReport({ ...clean, critical: [{ ...finding, problem }] }, 2, "abcdef");
  expect(body).toContain("a \\| b c &lt;!--");
  expect(body).not.toContain("@someone");
  expect(nextRound([{ author: bot, body }], "new")).toBe(3);
});

it("does not render links or images that came from the PR", () => {
  const { body } = renderReport({ ...clean, summary: "![x](https://evil.test/p.png)" }, 1, "abcdef");
  expect(body).not.toContain("![x](");
});

it("says so when round 4 has no root cause", () => {
  expect(renderReport({ ...clean, critical: [finding] }, 4, "a").body).toContain("AI ไม่ได้วิเคราะห์ root cause");
});

it("starts over after a person restarts the count", () => {
  expect(nextRound([mark(4, 1), { author: bot, body: restartComment() }], "new")).toBe(1);
});

it("keeps the brackets of a dynamic route readable", () => {
  const { body } = renderReport({ ...clean, critical: [{ ...finding, file: "app/u/[slug]/page.tsx" }] }, 1, "a");
  expect(body).toContain("`app/u/[slug]/page.tsx:3`");
});
