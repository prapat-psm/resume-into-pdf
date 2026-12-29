"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUserId } from "@/lib/auth";
import { KEYWORDS } from "@/lib/keywords";
import { profileStore } from "@/lib/profile-store";

const Draft = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อ").max(80, "ชื่อยาวเกิน 80 ตัวอักษร"),
  email: z.email("อีเมลไม่ถูกต้อง").max(254, "อีเมลยาวเกิน 254 ตัวอักษร"),
  skills: z.array(z.enum(KEYWORDS.map(({ en }) => en), "มีทักษะที่ระบบไม่รู้จัก")),
});

export async function createProfile(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const userId = await getUserId();
  if (!userId) return { error: "หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่ในแท็บอื่น แล้วกดสร้างอีกครั้ง" };

  const draft = Draft.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    skills: form.getAll("skills"),
  });
  if (!draft.success) return { error: draft.error.issues[0].message };

  const { slug } = await profileStore.save(userId, draft.data);
  revalidatePath("/"); // so going back shows the new profile
  redirect(`/u/${slug}`);
}

export async function deleteProfile(): Promise<{ error?: string }> {
  const userId = await getUserId();
  if (!userId) return { error: "ยังไม่ได้ลบ เพราะหมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่ในแท็บอื่น แล้วกดลบอีกครั้ง" };

  await profileStore.remove(userId);
  redirect("/");
}
