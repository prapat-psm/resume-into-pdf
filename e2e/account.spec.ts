import { expect, test, type Page } from "@playwright/test";
import { makePdf } from "../test/make-pdf";
import { endSessions, newAccount, signInAgain, useOldLink } from "../test/accounts";
import { signInAsNewUser } from "./session";

async function readResume(page: Page, name: string) {
  await page.goto("/");
  await page.getByLabel("ไฟล์ PDF").setInputFiles({
    name: "cv.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await makePdf([name, "jane@example.com", "React"])),
  });
  await page.getByRole("button", { name: "อ่านเรซูเม่" }).click();
  await expect(page.getByLabel("ชื่อ")).toHaveValue(name);
}

async function createProfile(page: Page, name: string) {
  await readResume(page, name);
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  return page.url();
}

async function share(page: Page) {
  await page.getByRole("button", { name: "แชร์หน้านี้" }).click();
  await expect(page.getByRole("button", { name: "หยุดแชร์" })).toBeVisible();
}

test("a visitor can only sign in, with Google", async ({ page, baseURL }) => {
  await page.goto("/");
  await expect(page.getByLabel("ไฟล์ PDF")).toHaveCount(0);

  await page.route("https://accounts.google.com/**", (route) => route.fulfill({ body: "Google" }));
  const leaving = page.waitForRequest("https://accounts.google.com/**");
  await page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" }).click();
  const target = new URL((await leaving).url()).searchParams;
  expect(target.get("redirect_uri")).toBe(`${baseURL}/api/auth/callback/google`);
  expect(target.get("scope")?.split(" ").sort()).toEqual(["email", "openid", "profile"]);

  // Pressing cancel at Google comes back with the state that belongs to this browser.
  await page.goto(`/api/auth/callback/google?error=access_denied&state=${target.get("state")}`);
  await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:3100\/\?login=failed/);
  await expect(page.getByText("เข้าสู่ระบบไม่สำเร็จ")).toBeVisible();
});

for (const query of ["code=forged&state=forged", "code=forged", "error=access_denied", ""]) {
  test(`a made-up return from Google is explained: "${query}"`, async ({ page }) => {
    await page.goto(`/api/auth/callback/google?${query}`);
    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:3100\/\?login=failed/);
    await expect(page.getByText("เข้าสู่ระบบไม่สำเร็จ")).toBeVisible();
  });
}

test("a profile opens for a visitor, without the email", async ({ page, context, browser }) => {
  await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  await share(page);

  const visitor = await browser.newPage();
  expect((await visitor.goto(url))?.status()).toBe(200);
  await expect(visitor.getByRole("heading", { name: "Jane Doe" })).toBeVisible();
  expect(await visitor.content()).not.toContain("jane@example.com");
  await visitor.close();
});

test("a new upload replaces the profile, and the old link leads to the new one", async ({ page, context }) => {
  await signInAsNewUser(context);
  const first = await createProfile(page, "Jane Doe");
  const next = await createProfile(page, "Janet Smith");
  expect(next).toBe(first.replace("jane-doe", "janet-smith"));
  await page.goto(first);
  await expect(page).toHaveURL(next);
  await page.goto("/");
  await expect(page.getByText("ลิงก์เดิมจะพาไปลิงก์ใหม่")).toBeVisible();
  await page.getByRole("link", { name: "เปิดหน้าโปรไฟล์" }).click();
  await expect(page.getByRole("heading", { name: "Janet Smith" })).toBeVisible();
});

test("says that a link from before the uuid stops working after a new upload", async ({ page, context }) => {
  const id = await signInAsNewUser(context);
  await createProfile(page, "Jane Doe");
  const old = `/u/${await useOldLink(id)}`;
  await page.goto("/");
  await expect(page.getByText("ลิงก์เดิมจะเปิดไม่ได้อีก")).toBeVisible();
  await expect(page.getByText("ลิงก์เดิมจะพาไปลิงก์ใหม่")).toBeHidden();
  await createProfile(page, "Jane Doe");
  expect((await page.goto(old))?.status()).toBe(404);
});

test("deleting removes only the user's own account", async ({ page, context, browser, baseURL }) => {
  await signInAsNewUser(context);
  const mine = await createProfile(page, "Jane Doe");
  const otherContext = await browser.newContext({ baseURL });
  await signInAsNewUser(otherContext);
  const otherPage = await otherContext.newPage();
  const theirs = await createProfile(otherPage, "Somchai Jaidee");
  await share(otherPage);

  await page.goto("/");
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByRole("button", { name: "ลบบัญชีและข้อมูล" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();

  expect((await page.goto(mine))?.status()).toBe(404);
  expect((await page.goto(theirs))?.status()).toBe(200);
  await otherContext.close();
});

test("keeps the draft when the session ends before saving", async ({ page, context }) => {
  const userId = await signInAsNewUser(context);
  await readResume(page, "Jane Doe");
  await page.getByLabel("ชื่อ").fill("Janet");
  await context.clearCookies();
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();
  await expect(page.getByText("หมดเวลาเข้าสู่ระบบ")).toBeVisible();
  await expect(page.getByLabel("ชื่อ")).toHaveValue("Janet");

  // The advice in the message has to work: sign in elsewhere, then press the button again.
  await context.addCookies(await signInAgain(userId));
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();
  await expect(page.getByRole("heading", { name: "Janet" })).toBeVisible();
});

test("keeps the draft when the server no longer knows the session", async ({ page, context }) => {
  const userId = await signInAsNewUser(context);
  await readResume(page, "Jane Doe");
  await page.getByLabel("ชื่อ").fill("Janet");
  await endSessions(userId);
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();
  await expect(page.getByText("หมดเวลาเข้าสู่ระบบ")).toBeVisible();
  await expect(page.getByLabel("ชื่อ")).toHaveValue("Janet");
});

test("a delete without a session asks to check, and deletes nothing", async ({ page, context }) => {
  await signInAsNewUser(context);
  const mine = await createProfile(page, "Jane Doe");
  await share(page);
  await page.goto("/");
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await context.clearCookies();
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByText("อาจถูกลบไปแล้ว")).toBeVisible();
  expect((await page.goto(mine))?.status()).toBe(200);
});

test("going back after creating a profile shows it on the home page", async ({ page, context }) => {
  await signInAsNewUser(context);
  await createProfile(page, "Jane Doe");
  await page.goBack();
  await expect(page.getByRole("link", { name: "เปิดหน้าโปรไฟล์" })).toBeVisible();
});

test("opens a profile for a visitor whose session has ended", async ({ page, context, browser }) => {
  await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  await share(page);
  const visitor = await browser.newContext();
  await endSessions(await signInAsNewUser(visitor));
  expect((await (await visitor.newPage()).goto(url))?.status()).toBe(200);
  await visitor.close();
});

test("names the size limit for a very large file", async ({ page, context }) => {
  await signInAsNewUser(context);
  await page.goto("/");
  await page.getByLabel("ไฟล์ PDF").setInputFiles({
    name: "cv.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(11 * 1024 * 1024),
  });
  await page.getByRole("button", { name: "อ่านเรซูเม่" }).click();
  await expect(page.getByText("ไฟล์ใหญ่เกิน 4 MB")).toBeVisible();
});

test("signs out", async ({ page, context }) => {
  await signInAsNewUser(context);
  await page.goto("/");
  await page.getByRole("button", { name: "ออกจากระบบ" }).click();
  await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();
});

test("only the owner sees a profile until it is shared, and again after sharing stops", async ({ page, context, browser }) => {
  await signInAsNewUser(context);
  const first = await createProfile(page, "Jane Doe");
  const url = await createProfile(page, "Janet Smith");
  const other = await browser.newContext();
  await signInAsNewUser(other);
  const visitor = await other.newPage();
  const seen = async () => (await visitor.goto(url))?.status();
  const nothing = async () => {
    for (const link of [url, first]) {
      expect((await visitor.goto(link))?.status()).toBe(404);
      expect(await visitor.content()).not.toContain("Janet Smith");
      expect(visitor.url()).toBe(link); // a redirect would tell the new name
    }
  };

  await expect(page.getByText("เฉพาะคุณที่เห็นหน้านี้")).toBeVisible();
  await nothing();
  await share(page);
  await expect(page.getByText("ทุกคนที่มีลิงก์เปิดดูได้")).toBeVisible();
  expect(await seen()).toBe(200);
  await expect(visitor.getByRole("button")).toHaveCount(0);

  await page.getByRole("button", { name: "หยุดแชร์" }).click();
  await expect(page.getByRole("button", { name: "แชร์หน้านี้" })).toBeVisible();
  await nothing();
  await share(page);
  expect(await seen()).toBe(200);
  await other.close();
});

test("the home page says whether the profile is shared", async ({ page, context }) => {
  await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  await page.goto("/");
  await expect(page.getByText("เฉพาะคุณที่เห็น")).toBeVisible();
  await page.goto(url);
  await share(page);
  await page.goBack();
  await expect(page.getByText("ทุกคนที่มีลิงก์เปิดดูได้")).toBeVisible();
});

test("copies the link to share", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  await share(page);
  await page.getByRole("button", { name: "คัดลอกลิงก์" }).click();
  await expect(page.getByText("คัดลอกแล้ว")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.getByRole("button", { name: "หยุดแชร์" }).click();
  await share(page);
  await expect(page.getByText("คัดลอกแล้ว")).toBeHidden();
});

test("sharing does not change when the session has ended", async ({ page, context }) => {
  const id = await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  await endSessions(id);
  await page.getByRole("button", { name: "แชร์หน้านี้" }).click();
  await expect(page.getByText("หมดเวลาเข้าสู่ระบบ")).toBeVisible();
  expect((await page.goto(url))?.status()).toBe(404);
});

test("a private profile answers a visitor like a link that does not exist", async ({ page, context, browser }) => {
  await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  await expect(page).toHaveTitle(/Jane Doe/);
  const visitor = await browser.newPage();
  const answer = async (link: string) => {
    const status = (await visitor.goto(link))?.status();
    await expect(visitor.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
    return { status, title: await visitor.title(), text: await visitor.locator("body").innerText() };
  };
  const hidden = await answer(url);
  expect(hidden.title).not.toContain("Jane");
  expect(hidden).toEqual(await answer(url.replace(/[^-]+$/, "000000000000")));
  await visitor.close();
});

test("the page source holds no email, and no account id for a visitor", async ({ page, context, browser }) => {
  const id = await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  await share(page);
  const own = await (await page.request.get(url)).text();
  expect(own).toContain("หยุดแชร์");
  expect(own).not.toContain("@example.com");

  const visitor = await browser.newContext();
  const seen = await (await visitor.request.get(url)).text();
  expect(seen).toContain("Jane Doe");
  expect(seen).not.toContain("@example.com");
  expect(seen).not.toContain(id);
  await visitor.close();
});

test("says so when the link cannot be copied", async ({ page, context }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("blocked"));
  });
  await signInAsNewUser(context);
  await createProfile(page, "Jane Doe");
  await share(page);
  await page.getByRole("button", { name: "คัดลอกลิงก์" }).click();
  await expect(page.getByText("คัดลอกไม่สำเร็จ")).toBeVisible();
  await expect(page.getByText("คัดลอกแล้ว")).toHaveCount(0);
});

test("a stale tab does what its button says, not the opposite", async ({ page, context, browser }) => {
  await signInAsNewUser(context);
  const url = await createProfile(page, "Jane Doe");
  const stale = await context.newPage();
  const visitor = await browser.newPage();
  const seen = async () => (await visitor.goto(url))?.status();

  await stale.goto(url);
  await share(page);
  await share(stale); // still offered sharing
  expect(await seen()).toBe(200);

  await page.getByRole("button", { name: "หยุดแชร์" }).click();
  await expect(page.getByRole("button", { name: "แชร์หน้านี้" })).toBeVisible();
  await stale.getByRole("button", { name: "หยุดแชร์" }).click();
  await expect(stale.getByRole("button", { name: "แชร์หน้านี้" })).toBeVisible();
  expect(await seen()).toBe(404);
  await visitor.close();
});

test("a tab of one account does not share the profile of another", async ({ page, context }) => {
  await signInAsNewUser(context);
  const theirs = await createProfile(page, "Somchai Jaidee");
  const somchai = await context.cookies();
  await signInAsNewUser(context);
  const mine = await createProfile(page, "Jane Doe");

  await context.addCookies(somchai); // switched in another tab
  await page.getByRole("button", { name: "แชร์หน้านี้" }).click();
  await expect(page.getByText("บัญชีอื่น")).toBeVisible();
  await context.clearCookies();
  for (const link of [mine, theirs]) expect((await page.goto(link))?.status()).toBe(404);
});

test("a failed change says so, and trying again works", async ({ page, context }) => {
  await signInAsNewUser(context);
  await createProfile(page, "Jane Doe");
  await context.setOffline(true);
  await page.getByRole("button", { name: "แชร์หน้านี้" }).click();
  await expect(page.getByText("ยังไม่แน่ใจว่าเปลี่ยนแล้วหรือไม่")).toBeVisible();
  await expect(page.getByText("เฉพาะคุณที่เห็นหน้านี้")).toBeVisible();
  await context.setOffline(false);
  await share(page);
  await expect(page.getByText("ยังไม่แน่ใจว่าเปลี่ยนแล้วหรือไม่")).toHaveCount(0);
});

// The second click of an impatient person lands after the first one is saved, where the next button now is.
for (const { from, to, width } of [
  { from: "แชร์หน้านี้", to: "หยุดแชร์" },
  { from: "หยุดแชร์", to: "แชร์หน้านี้" },
  { from: "แชร์หน้านี้", to: "หยุดแชร์", width: 320 }, // narrow enough for the buttons to wrap
  { from: "หยุดแชร์", to: "แชร์หน้านี้", width: 320 },
]) {
  test(`pressing "${from}" twice does not undo it${width ? ` at ${width}px` : ""}`, async ({ page, context }) => {
    if (width) await page.setViewportSize({ width, height: 700 });
    await signInAsNewUser(context);
    await createProfile(page, "Jane Doe");
    if (from === "หยุดแชร์") await share(page);
    const box = (await page.getByRole("button", { name: from }).boundingBox())!;
    for (const part of [0.1, 0.5, 0.9]) {
      await page.mouse.click(box.x + box.width * part, box.y + box.height / 2);
      await expect(page.getByRole("button", { name: to })).toBeVisible();
      await page.waitForTimeout(300); // long enough for a wrong change to be saved
    }
    await expect(page.getByRole("button", { name: to })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: to })).toBeVisible();
  });
}

test("sharing with the keyboard keeps the place on the page, and a second Enter does not undo it", async ({ page, context }) => {
  await signInAsNewUser(context);
  await createProfile(page, "Jane Doe");
  await page.getByRole("button", { name: "แชร์หน้านี้" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("ทุกคนที่มีลิงก์เปิดดูได้")).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "คัดลอกลิงก์" })).toBeFocused();
  await expect(page.getByRole("button", { name: "หยุดแชร์" })).toBeVisible();
});

for (const shared of [false, true]) {
  test(`going back after signing out from a ${shared ? "shared" : "private"} profile`, async ({ page, context }) => {
    await signInAsNewUser(context);
    const url = await createProfile(page, "Jane Doe");
    if (shared) await share(page);
    await page.goBack();
    await page.getByRole("link", { name: "เปิดหน้าโปรไฟล์" }).click();
    await expect(page.getByRole("heading", { name: "Jane Doe" })).toBeVisible();
    await page.goto("/");
    await page.getByRole("button", { name: "ออกจากระบบ" }).click();
    await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();

    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { name: shared ? "Jane Doe" : "ไม่พบหน้านี้" })).toBeVisible();
    await expect(page.getByText("Jane Doe")).toHaveCount(shared ? 1 : 0);
    await expect(page.getByRole("button", { name: /แชร์/ })).toHaveCount(0);
    expect(await page.content()).not.toContain("@example.com");
    await page.evaluate(() => history.back());
    await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();
    expect(await page.content()).not.toContain("@example.com");
  });
}

test("backing out of a delete keeps the profile", async ({ page, context }) => {
  await signInAsNewUser(context);
  const mine = await createProfile(page, "Jane Doe");

  await page.goto("/");
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await expect(page.getByText("กู้คืนไม่ได้")).toBeVisible();
  await page.getByRole("button", { name: "ไม่ลบ" }).click();
  await expect(page.getByRole("button", { name: "ยืนยันลบบัญชี" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "ลบบัญชีและข้อมูล" })).toBeVisible();
  expect((await page.goto(mine))?.status()).toBe(200);
});

test("a failed delete says so, and trying again works", async ({ page, context }) => {
  await signInAsNewUser(context);
  await createProfile(page, "Jane Doe");

  await page.goto("/");
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByText("ยังไม่แน่ใจว่าลบแล้ว")).toBeVisible();

  await context.setOffline(false);
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();
});

test("shows which account is signed in, and lets it be deleted before a profile exists", async ({ page, context }) => {
  const { email, cookies } = await newAccount();
  await context.addCookies(cookies);
  await page.goto("/");
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();
});

test("a second tab does not say that a deleted account still exists", async ({ page, context }) => {
  await signInAsNewUser(context);
  const second = await context.newPage();
  for (const tab of [page, second]) {
    await tab.goto("/");
    await tab.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  }
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();
  await second.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(second.getByText("อาจถูกลบไปแล้ว")).toBeVisible();
});

test("a draft from before the account was deleted says how to go on", async ({ page, context }) => {
  await signInAsNewUser(context);
  await readResume(page, "Jane Doe");
  const second = await context.newPage();
  await second.goto("/");
  await second.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await second.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(second.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();

  await signInAsNewUser(context); // the same person gets a new account
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();
  await expect(page.getByText("โหลดหน้านี้ใหม่เพื่อใช้บัญชีนี้")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("ไฟล์ PDF")).toBeVisible();
});

test("a delete that has started cannot look cancelled", async ({ page, context }) => {
  await signInAsNewUser(context);
  await page.goto("/");
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("/", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByRole("button", { name: "กำลังลบ" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "ไม่ลบ" })).toBeDisabled();
  answer();
  await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();
});

test("going forward after a delete does not show the old profile", async ({ page, context }) => {
  await signInAsNewUser(context);
  await createProfile(page, "Jane Doe");
  await page.goBack();
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" })).toBeVisible();
  await page.goForward();
  await expect(page).toHaveURL(/\/u\//);
  await expect(page.getByRole("heading", { name: "ไม่พบหน้านี้" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Jane Doe" })).toHaveCount(0);
});

test("a long email does not make a phone scroll sideways", async ({ page, context }) => {
  const { cookies } = await newAccount(`${crypto.randomUUID().replaceAll("-", "")}averylongname@example.com`);
  await context.addCookies(cookies);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("a tab opened by one account does not change another", async ({ page, context }) => {
  await signInAsNewUser(context);
  const theirs = await createProfile(page, "Somchai Jaidee");
  const somchai = await context.cookies();

  await signInAsNewUser(context);
  await readResume(page, "Jane Doe");
  await context.addCookies(somchai); // switched in another tab
  await page.getByRole("button", { name: "สร้างหน้าโปรไฟล์" }).click();
  await expect(page.getByText("บัญชีอื่น")).toBeVisible();
  await expect(page.getByLabel("ชื่อ")).toHaveValue("Jane Doe");
  await page.getByRole("button", { name: "ลบบัญชีและข้อมูล" }).click();
  await page.getByRole("button", { name: "ยืนยันลบบัญชี" }).click();
  await expect(page.getByText("ยังไม่ได้ลบ")).toBeVisible();

  await page.goto(theirs);
  await expect(page.getByRole("heading", { name: "Somchai Jaidee" })).toBeVisible();
});

// Better Auth offers many more addresses. The app does not use them, and some accept data from anyone.
test("only the return from Google is open", async ({ page, context }) => {
  await signInAsNewUser(context);
  for (const path of ["sign-in/social", "sign-up/email", "update-user", "revoke-sessions"]) {
    expect((await page.request.post(`/api/auth/${path}`, { data: { name: "x" } })).status(), path).toBe(404);
  }
  expect((await page.request.get("/api/auth/get-session")).status()).toBe(404);
});
