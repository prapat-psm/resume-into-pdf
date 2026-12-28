import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { makePdf } from "@/test/make-pdf";
import { POST } from "./route";

function upload(bytes: Uint8Array) {
  const form = new FormData();
  form.set("file", new File([bytes as BlobPart], "cv.pdf"));
  return POST(new Request("http://test/api/parse", { method: "POST", body: form }));
}

it("returns a draft from a PDF", async () => {
  const res = await upload(await makePdf(["Jane Doe", "jane@example.com", "Next.js"]));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ name: "Jane Doe", email: "jane@example.com", skills: ["Next.js"] });
});

// Printed from Chromium in two columns. Its tone marks are private use characters.
it("reads a real Thai PDF", async () => {
  const res = await upload(new Uint8Array(await readFile("test/fixtures/thai-resume.pdf")));
  expect(await res.json()).toEqual({
    name: "น้ำผึ้ง ใจดี",
    email: "namphueng@example.com",
    skills: [
      "React Native",
      "Next.js",
      "JavaScript",
      "PostgreSQL",
      "Teamwork",
      "Leadership",
      "Problem Solving",
    ],
  });
});

it("rejects a non-PDF renamed to .pdf", async () => {
  expect((await upload(new TextEncoder().encode("hello"))).status).toBe(400);
});

it("rejects a request that is not a form", async () => {
  const res = await POST(new Request("http://test/api/parse", { method: "POST", body: "{}" }));
  expect(res.status).toBe(400);
});

it("rejects a file over 4 MB", async () => {
  expect((await upload(new Uint8Array(4 * 1024 * 1024 + 1))).status).toBe(413);
});

it("rejects a PDF with no text", async () => {
  const res = await upload(await makePdf([]));
  expect(res.status).toBe(422);
  expect((await res.json()).error).toContain("อ่านข้อความ");
});

it("rejects a broken PDF", async () => {
  expect((await upload(new TextEncoder().encode("%PDF-broken"))).status).toBe(422);
});
