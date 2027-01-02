import { expect, test, type Page } from "@playwright/test";
import { makePdf } from "../test/make-pdf";
import { signInAsNewUser } from "./session";

test.beforeEach(async ({ context }) => void (await signInAsNewUser(context)));

async function upload(page: Page, lines: string[]) {
  await page.goto("/");
  await page.getByLabel("ไฟล์ PDF").setInputFiles({
    name: "cv.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await makePdf(lines)),
  });
  await page.getByRole("button", { name: "อ่านเรซูเม่" }).click();
}

test("upload, correct the draft, get a profile without the email", async ({ page }) => {
  await upload(page, ["RESUME", "S E N I O R  F R O N T E N D  D E V E L O P E R", "Jane Doe", "jane@example.com", "React Native, Docker, Leadership"]);
  await expect(page.getByLabel("ชื่อ")).toHaveValue("Jane Doe");
  await expect(page.getByLabel("ตำแหน่งงาน")).toHaveValue("SENIOR FRONTEND DEVELOPER");
  await page.getByLabel("ตำแหน่งงาน").fill("Senior Frontend Developer");

  await page.getByRole("checkbox", { name: "Docker" }).uncheck();
  await page.getByText("เพิ่มทักษะที่ระบบไม่พบ").click();
  await page.getByRole("checkbox", { name: "Figma" }).check();
  await page.getByText("เพิ่มทักษะที่ระบบไม่พบ").click();
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();

  await expect(page).toHaveURL(/\/u\/jane-doe-senior-frontend-developer-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
  await expect(page.getByRole("heading", { name: "Jane Doe" })).toBeVisible();
  await expect(page.getByText("Senior Frontend Developer", { exact: true })).toBeVisible();
  for (const skill of ["React Native", "ภาวะผู้นำ", "Figma"]) {
    await expect(page.getByText(skill, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("Docker")).toHaveCount(0);
  expect(await page.content()).not.toContain("jane@example.com");
});

test("keeps what the user typed when the server refuses it", async ({ page }) => {
  await upload(page, ["Jane Doe", "jane@example.com", "React"]);
  await page.getByLabel("ชื่อ").fill("Janet");
  await page.getByLabel("ตำแหน่งงาน").fill("Tester");
  // The browser accepts an address without a dot, the server does not.
  await page.getByLabel("อีเมล").fill("janet@example");
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();

  await expect(page.getByText("อีเมลไม่ถูกต้อง")).toBeVisible();
  await expect(page.getByLabel("ชื่อ")).toHaveValue("Janet");
  await expect(page.getByLabel("ตำแหน่งงาน")).toHaveValue("Tester");
  await expect(page.getByRole("checkbox", { name: "React", exact: false }).first()).toBeChecked();
});

test("explains a PDF that has no text", async ({ page }) => {
  await upload(page, []);
  await expect(page.getByText("อ่านข้อความจาก PDF ไม่ได้")).toBeVisible();
});

test("answers 404 for an unknown profile", async ({ page }) => {
  expect((await page.goto("/u/missing"))?.status()).toBe(404);
});

test("keeps the draft when saving fails", async ({ page, context }) => {
  await upload(page, ["Jane Doe", "jane@example.com", "React"]);
  await page.getByLabel("ชื่อ").fill("Janet");
  await context.setOffline(true);
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();

  await expect(page.getByText("บันทึกไม่สำเร็จ")).toBeVisible();
  await expect(page.getByLabel("ชื่อ")).toHaveValue("Janet");
});

test("a double click creates one profile", async ({ page }) => {
  await upload(page, ["Double Click", "double@example.com", "React"]);
  let saves = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && !request.url().includes("/api/")) saves += 1;
  });
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).dblclick();

  await expect(page).toHaveURL(/\/u\/double-click-/);
  expect(saves).toBe(1);
});
