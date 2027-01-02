"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { KEYWORDS } from "@/lib/keywords";
import { profileStore } from "@/lib/profile-store";
import { CONTROL } from "@/lib/thai";

const cleanText = z.string().transform((text) => text.replace(CONTROL, "").trim());

const Draft = z.object({
  name: cleanText
    .pipe(z.string().regex(/\p{L}/u, "กรุณากรอกชื่อ").max(80, "ชื่อยาวเกิน 80 ตัวอักษร")),
  position: cleanText.pipe(z.string().max(80, "ตำแหน่งงานยาวเกิน 80 ตัวอักษร")),
  email: z.email("อีเมลไม่ถูกต้อง").max(254, "อีเมลยาวเกิน 254 ตัวอักษร"),
  skills: z.array(z.enum(KEYWORDS.map(({ en }) => en), "มีทักษะที่ระบบไม่รู้จัก")),
});

// shownTo is the account the page was opened with. It is only compared, never used as the owner: someone can
// switch accounts in another tab, and then this page would change a profile it does not show.

export async function createProfile(
  shownTo: string,
  _prev: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  const userId = await getUserId();
  if (!userId) return { error: "หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่ในแท็บอื่น แล้วกดสร้างอีกครั้ง" };
  if (userId !== shownTo) {
    return { error: "ยังไม่ได้บันทึก เพราะตอนนี้เข้าสู่ระบบด้วยบัญชีอื่น กลับไปใช้บัญชีเดิมในแท็บอื่นแล้วกดสร้างอีกครั้ง หรือโหลดหน้านี้ใหม่เพื่อใช้บัญชีนี้ (ต้องอัปโหลดใหม่)" };
  }

  const draft = Draft.safeParse({
    name: form.get("name"),
    position: form.get("position") ?? "",
    email: form.get("email"),
    skills: form.getAll("skills"),
  });
  if (!draft.success) return { error: draft.error.issues[0].message };

  const { slug } = await profileStore.save(userId, draft.data);
  revalidatePath("/"); // so going back shows the new profile
  redirect(`/u/${slug}`);
}

export async function setSharing(shownTo: string, shared: boolean): Promise<{ error?: string }> {
  if (!z.boolean().safeParse(shared).success) return { error: "คำขอไม่ถูกต้อง โหลดหน้านี้ใหม่แล้วลองอีกครั้ง" };
  const userId = await getUserId();
  if (!userId) return { error: "หมดเวลาเข้าสู่ระบบ ยังไม่ได้เปลี่ยนการแชร์ กรุณาเข้าสู่ระบบใหม่ที่หน้าแรกในแท็บอื่น แล้วกดอีกครั้ง" };
  if (userId !== shownTo) {
    return { error: "ยังไม่ได้เปลี่ยนการแชร์ เพราะตอนนี้เข้าสู่ระบบด้วยบัญชีอื่น โหลดหน้านี้ใหม่เพื่อดูว่าเป็นบัญชีไหน" };
  }

  await profileStore.setShared(userId, shared);
  revalidatePath("/", "layout"); // the home page says it too
  return {};
}

export async function deleteAccount(shownTo: string): Promise<{ error?: string }> {
  const userId = await getUserId();
  // Deleting also ends the session, so this can be a second tab: signing in again would create a new account.
  if (!userId) return { error: "ไม่ได้เข้าสู่ระบบแล้ว บัญชีนี้อาจถูกลบไปแล้ว โหลดหน้านี้ใหม่เพื่อตรวจ" };
  if (userId !== shownTo) {
    return { error: "ยังไม่ได้ลบ เพราะตอนนี้เข้าสู่ระบบด้วยบัญชีอื่น โหลดหน้านี้ใหม่เพื่อดูว่าเป็นบัญชีไหน" };
  }

  await profileStore.removeAccount(userId);
  revalidatePath("/", "layout"); // so going forward does not show the deleted profile
  redirect("/");
}
