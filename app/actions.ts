"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { KEYWORDS } from "@/lib/keywords";
import { profileStore } from "@/lib/profile-store";

const Draft = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อ").max(80, "ชื่อยาวเกิน 80 ตัวอักษร"),
  email: z.email("อีเมลไม่ถูกต้อง"),
  skills: z.array(z.enum(KEYWORDS.map(({ en }) => en), "มีทักษะที่ระบบไม่รู้จัก")),
});

export async function createProfile(_prev: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const draft = Draft.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    skills: form.getAll("skills"),
  });
  if (!draft.success) return { error: draft.error.issues[0].message };

  const { slug } = await profileStore.create(draft.data);
  redirect(`/u/${slug}`);
}
