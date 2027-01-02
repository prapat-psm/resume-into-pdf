import { expect, it } from "vitest";
import { parseResume } from "./parse";

it("reads name, email and skills", () => {
  expect(parseResume("Jane Doe\njane@example.com\nSkills: React, Vitest")).toEqual({
    name: "Jane Doe",
    position: "",
    email: "jane@example.com",
    skills: ["React", "Vitest"],
  });
});

it.each(["RESUME", "Curriculum Vitae", "CV", "เรซูเม่", "ประวัติส่วนตัว"])('skips the "%s" title line', (title) => {
  expect(parseResume(`${title}\nJane Doe`).name).toBe("Jane Doe");
});

it("keeps a Thai name", () => {
  expect(parseResume("สมชาย ใจดี\nsomchai@example.com").name).toBe("สมชาย ใจดี");
});

it.each(["ชื่อ-นามสกุล: สมชาย ใจดี", "ชื่อ : สมชาย ใจดี", "Name: สมชาย ใจดี"])('drops the label in "%s"', (line) => {
  expect(parseResume(line).name).toBe("สมชาย ใจดี");
});

it("repairs the split sara am that PDFs produce", () => {
  expect(parseResume("นํ้าฝน ใจดี").name).toBe("น้ำฝน ใจดี");
});

it("repairs tone marks that PDFs store as private use characters", () => {
  expect(parseResume("ผ\uF70Bูชาย ตน\uF70A").name).toBe("ผู้ชาย ตน่");
});

it("returns empty values instead of guessing", () => {
  expect(parseResume("jane_at_example\n081-234-5678")).toEqual({ name: "", position: "", email: "", skills: [] });
});

it.each(["Contact", "ติดต่อ", "ข้อมูลส่วนตัว", "Personal Information", "Skills:", "Curriculum Vitae (CV)", "Name", "ชื่อ-นามสกุล"])(
  'does not take the heading "%s" as the name',
  (heading) => {
    expect(parseResume(`${heading}\nJane Doe`).name).toBe("Jane Doe");
    expect(parseResume(heading).name).toBe("");
  },
);

it("drops a name label that has no colon", () => {
  expect(parseResume("ชื่อ สมชาย ใจดี").name).toBe("สมชาย ใจดี");
});

// Postgres refuses to store a NUL, and nobody can see one to remove it.
it("drops control characters that a PDF puts inside a word", () => {
  expect(parseResume("Ja\u0000ne\u0007 Doe\njane@example.com").name).toBe("Jane Doe");
});

it.each([
  ["a title under the name", "Jane Doe\nSenior Frontend Developer"],
  ["a title above the name", "Senior Frontend Developer\nJane Doe"],
  ["a title beside the name", "Jane Doe | Senior Frontend Developer"],
  ["a title after a comma", "Jane Doe, Senior Frontend Developer"],
  ["a title after a dash, with a place", "Jane Doe - Senior Frontend Developer, Bangkok"],
  ["a title with a label", "Name: Jane Doe\nPosition: Senior Frontend Developer"],
  ["a place beside the title", "Senior Frontend Developer, Bangkok\nJane Doe"],
])("tells the name and the position apart: %s", (_, text) => {
  expect(parseResume(`${text}\njane@example.com`)).toMatchObject({
    name: "Jane Doe",
    position: "Senior Frontend Developer",
  });
});

it.each(["นักพัฒนาซอฟต์แวร์", "วิศวกรซอฟต์แวร์", "ผู้จัดการฝ่ายขาย"])("reads the Thai position %s", (position) => {
  expect(parseResume(`ตำแหน่ง: ${position}\nสมชาย ใจดี`)).toMatchObject({ name: "สมชาย ใจดี", position });
});

it("does not take a name that starts like a Thai job as the position", () => {
  expect(parseResume("นักรบ ใจดี")).toMatchObject({ name: "นักรบ ใจดี", position: "" });
});

it("does not take a sentence about work as the position", () => {
  expect(parseResume("Jane Doe\nI am a developer who enjoys building useful things").position).toBe("");
});

it("keeps a name written with a comma", () => {
  expect(parseResume("Doe, Jane").name).toBe("Doe, Jane");
});
