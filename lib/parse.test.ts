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

it.each(["•", "·", "–", "—"])("splits the name from the position at %s", (mark) => {
  expect(parseResume(`Jane Doe ${mark} Developer`)).toMatchObject({ name: "Jane Doe", position: "Developer" });
});

it("keeps a name that has a hyphen or a job inside a word", () => {
  expect(parseResume("Anne-Marie Leadbetter | Developer")).toMatchObject({
    name: "Anne-Marie Leadbetter",
    position: "Developer",
  });
});

it("takes the first position, not one from an earlier job", () => {
  expect(parseResume("Jane Doe\nSenior Developer\nExperience\nJunior Tester").position).toBe("Senior Developer");
});

it.each(["Job title", "Title"])("drops the label %s from the position", (label) => {
  expect(parseResume(`Jane Doe\n${label}: Developer`).position).toBe("Developer");
});

it("reads a position of six words", () => {
  const position = "Senior Software Engineer and Team Lead";
  expect(parseResume(`Jane Doe\n${position}`).position).toBe(position);
});

it.each(["Developer 2019", `นักพัฒนา${"ก".repeat(80)}`])("does not take a line with a year or a long line as the position: %s", (line) => {
  expect(parseResume(`Jane Doe\n${line}`).position).toBe("");
});

it.each(["Paul Nurse", "Jane Architect", "Teacher Smith"])("keeps the name %s, which has a job in it", (name) => {
  expect(parseResume(`${name}\nBangkok, Thailand\nBackend Developer`)).toMatchObject({ name, position: "Backend Developer" });
});

it("believes a name label", () => {
  expect(parseResume("Name: Jane Lead\nBangkok")).toMatchObject({ name: "Jane Lead", position: "" });
});

it("takes the title off the end of a name", () => {
  expect(parseResume("Jane Doe Software Engineer\nBangkok, Thailand")).toMatchObject({
    name: "Jane Doe",
    position: "Software Engineer",
  });
});

it("finds a name that stands after the title", () => {
  expect(parseResume("Software Engineer | Somchai Jaidee").name).toBe("Somchai Jaidee");
});

it.each(["Led by manager", "I am a developer"])("does not take the short sentence %j as the position", (sentence) => {
  expect(parseResume(`Jane Doe\n${sentence}\nSoftware Engineer`).position).toBe("Software Engineer");
});

it.each(["UX/UI Designer", "Sr. Software Engineer", "Game Developer"])("reads %s above the name, with an older job below", (position) => {
  expect(parseResume(`${position}\nJane Doe\nExperience\nGraphic Designer`)).toMatchObject({ name: "Jane Doe", position });
});

it("does not read an unknown title as a name because of an older job", () => {
  expect(parseResume("Blockchain Developer\nJane Doe\nWork Experience\nGraphic Designer")).toMatchObject({
    name: "Jane Doe",
    position: "Blockchain Developer",
  });
});

it("knows a name with a job in it by the email", () => {
  expect(parseResume("Paul Nurse\nBangkok, Thailand\npaul.n@example.com")).toMatchObject({ name: "Paul Nurse", position: "" });
  expect(parseResume("Blockchain Developer\nJane Doe\njane@example.com\nProject Manager")).toMatchObject({
    name: "Jane Doe",
    position: "Blockchain Developer",
  });
});

it.each([
  ["Position:Developer\nJane Doe", "Jane Doe", "Developer"],
  ["ตำแหน่ง:นักพัฒนา\nสมชาย ใจดี", "สมชาย ใจดี", "นักพัฒนา"],
  ["Position\nDeveloper\nName\nJane Doe", "Jane Doe", "Developer"],
  ["ตำแหน่งงาน\nเจ้าหน้าที่ธุรการ\nสมชาย ใจดี", "สมชาย ใจดี", "เจ้าหน้าที่ธุรการ"],
])("reads the label in %j", (text, name, position) => {
  expect(parseResume(text)).toMatchObject({ name, position });
});

it("does not take a Thai sentence as the position", () => {
  const text = "สมชาย ใจดี\nพนักงานที่ขยันและพร้อมเรียนรู้\nผู้จัดการพื้นที่";
  expect(parseResume(text).position).toBe("ผู้จัดการพื้นที่");
});

it("keeps a name with a job in it when neither an email nor another title helps", () => {
  expect(parseResume("Paul Nurse\nBangkok, Thailand").name).toBe("Paul Nurse");
  expect(parseResume("Paul Nurse\nBangkok, Thailand\npnurse@example.com").name).toBe("Paul Nurse");
  expect(parseResume("Paul Nurse\nChiang Mai, Thailand").name).toBe("Paul Nurse");
  expect(parseResume("Jane Doe Developer\nBangkok").name).toBe("Jane Doe Developer");
});

it.each(["ประสบการณ์การทำงาน", "EXPERIENCES", "Experience (3 years)", "Career"])(
  "keeps an unknown title above a Thai name apart from an older job under %s",
  (heading) => {
    expect(parseResume(`Blockchain Developer\nสมชาย ใจดี\nsomchai@example.com\n${heading}\nGraphic Designer`)).toMatchObject({
      name: "สมชาย ใจดี",
      position: "Blockchain Developer",
    });
  },
);

it.each([
  "ผู้จัดการฝ่ายท่องเที่ยว",
  "เจ้าหน้าที่ที่ดิน",
  "ผู้ดูแลระบบสถานที่",
  "เจ้าหน้าที่รักษาความปลอดภัย",
  "ผู้ช่วยที่รักษาการผู้จัดการ",
  "ผู้จัดการพื้นที่มีนบุรี",
])("reads %s, which has ที่ in it", (position) => {
  expect(parseResume(`${position}\nสมชาย ใจดี`)).toMatchObject({ name: "สมชาย ใจดี", position });
});

it.each([
  ["Name: Jane Doe", "Jane Doe"],
  ["ชื่อ: สมชาย ใจดี", "สมชาย ใจดี"],
  ["สมชาย ใจดี (ชาย)", "สมชาย ใจดี (ชาย)"],
  ["Jane Doe | Bangkok", "Jane Doe | Bangkok"],
  ["Jane Doe – Bangkok", "Jane Doe – Bangkok"],
  ["Jane Doe, MBA", "Jane Doe, MBA"],
  ["Jane O’Brien", "Jane O’Brien"],
])("reads the name from %s below an unknown title", (line, name) => {
  expect(parseResume(`Blockchain Developer\n${line}`)).toMatchObject({ name, position: "Blockchain Developer" });
});

it.each(["พนักงานที่ขยันและพร้อมเรียนรู้", "นักพัฒนาที่รักการเรียนรู้", "เจ้าหน้าที่ที่มีประสบการณ์"])(
  "does not read the sentence %s as a position",
  (sentence) => {
    expect(parseResume(`สมชาย ใจดี\n${sentence}`)).toMatchObject({ name: "สมชาย ใจดี", position: "" });
  },
);
