"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteProfile } from "./actions";
import { ErrorMessage } from "./error-message";

export function MyProfile({ slug }: { slug: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, confirmDelete, deleting] = useActionState(deleteProfile, {});

  return (
    <section aria-label="โปรไฟล์ของฉัน" className="mb-6 grid gap-2">
      <Link href={`/u/${slug}`} className="justify-self-start font-medium text-primary underline underline-offset-4">
        เปิดหน้าโปรไฟล์
      </Link>
      <p className="text-sm text-muted-foreground">อัปโหลดใหม่จะแทนที่ข้อมูลเดิม ลิงก์เดิมยังใช้ได้</p>
      {confirming ? (
        <form action={confirmDelete} className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm">ลบแล้วกู้คืนไม่ได้ และลิงก์นี้จะเปิดไม่ได้อีก</p>
          <ErrorMessage text={state.error} />
          <Button type="submit" variant="outline" disabled={deleting}>
            {deleting ? "กำลังลบ…" : "ยืนยันลบข้อมูล"}
          </Button>
          <Button type="button" variant="ghost" autoFocus onClick={() => setConfirming(false)}>
            ไม่ลบ
          </Button>
        </form>
      ) : (
        <Button variant="ghost" className="-ml-4 justify-self-start" onClick={() => setConfirming(true)}>
          ลบข้อมูลของฉัน
        </Button>
      )}
    </section>
  );
}
