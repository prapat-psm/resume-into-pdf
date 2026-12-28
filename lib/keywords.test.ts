import { expect, it } from "vitest";
import { KEYWORDS, matchKeywords } from "./keywords";

it("maps aliases to one canonical name", () => {
  expect(matchKeywords("reactjs, React.js, NEXTJS, node.js")).toEqual(["React", "Next.js", "Node.js"]);
});

it("respects word boundaries", () => {
  expect(matchKeywords("JavaScript and reactive design")).toEqual(["JavaScript"]);
});

it("does not count React Native as React", () => {
  expect(matchKeywords("React Native developer")).toEqual(["React Native"]);
});

it('does not treat the verb "go" as the language', () => {
  expect(matchKeywords("go to market")).toEqual([]);
  expect(matchKeywords("Golang services")).toEqual(["Go"]);
});

it("matches a phrase that wraps onto the next line", () => {
  expect(matchKeywords("React\nNative")).toEqual(["React Native"]);
});

it("finds Thai keywords inside text without spaces", () => {
  expect(matchKeywords("มีทักษะการทำงานเป็นทีมและภาวะผู้นำ")).toEqual(["Teamwork", "Leadership"]);
});

it("gives the same name for the Thai and the English word", () => {
  expect(matchKeywords("การสื่อสาร")).toEqual(matchKeywords("Communication"));
});

it("does not count จาวาสคริปต์ as จาวา", () => {
  expect(matchKeywords("จาวาสคริปต์")).toEqual(["JavaScript"]);
  expect(matchKeywords("จาวา")).toEqual(["Java"]);
});

it("matches Thai typed without its tone marks", () => {
  expect(matchKeywords("จาวาสคริปต การทํางานเป็นทีม ภาวะผูนํา การแกปัญหา")).toEqual([
    "JavaScript",
    "Teamwork",
    "Leadership",
    "Problem Solving",
  ]);
});

it("keeps both languages for every keyword, with no alias claimed twice", () => {
  const aliases = KEYWORDS.flatMap((keyword) => keyword.aliases.map((alias) => alias.toLowerCase()));
  expect(new Set(aliases).size).toBe(aliases.length);
  for (const { en, th, aliases } of KEYWORDS) {
    expect(en).toBeTruthy();
    expect(th, en).toMatch(/[ก-๙]/);
    expect(aliases.some((alias) => /[ก-๙]/.test(alias)), `${en} needs a Thai alias`).toBe(true);
    expect(aliases.some((alias) => /[a-z]/i.test(alias)), `${en} needs an English alias`).toBe(true);
  }
});

it.each([
  ["Next JS, Node JS", ["Next.js", "Node.js"]],
  ["Microsoft Office (Word, Excel)", ["Microsoft Excel"]],
  ["UX Designer", ["UX/UI Design"]],
  ["Vue3", ["Vue.js"]],
  ["JAVA SCRIPT", ["JavaScript"]],
  ["ฝ่ายขาย", ["Sales"]],
  ["ทำงาน\u200Bเป็นทีม", ["Teamwork"]],
])("finds the common spelling in %s", (text, expected) => {
  expect(matchKeywords(text)).toEqual(expected);
});

it("ignores links and emails, where a word is not a skill", () => {
  expect(matchKeywords("github.com/jane https://react.dev/x sales@example.com")).toEqual([]);
  expect(matchKeywords("Git, React/Next.js")).toEqual(["React", "Next.js", "Git"]);
});
