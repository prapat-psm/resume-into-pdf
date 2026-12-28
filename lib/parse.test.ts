import { expect, it } from "vitest";
import { parseResume } from "./parse";

it("reads name, email and skills", () => {
  expect(parseResume("Jane Doe\njane@example.com\nSkills: React, Vitest")).toEqual({
    name: "Jane Doe",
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
  expect(parseResume("jane_at_example\n081-234-5678")).toEqual({ name: "", email: "", skills: [] });
});
