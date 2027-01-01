"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { deleteAccount } from "./actions";
import { ErrorMessage } from "./error-message";

async function confirmDelete(accountId: string): Promise<{ error?: string }> {
  try {
    return await deleteAccount(accountId);
  } catch (error) {
    unstable_rethrow(error); // redirect() works by throwing
    return { error: "ระบบไม่ตอบกลับ ยังไม่แน่ใจว่าลบแล้วหรือไม่ ลองกดอีกครั้ง หรือโหลดหน้านี้ใหม่เพื่อตรวจ" };
  }
}

export function DeleteAccount({ accountId }: { accountId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, submit, deleting] = useActionState(() => confirmDelete(accountId), {});

  if (!confirming) {
    return (
      <Button variant="ghost" className="-ml-4" onClick={() => setConfirming(true)}>
        ลบบัญชีและข้อมูล
      </Button>
    );
  }
  return (
    <form action={submit} className="flex flex-wrap items-center gap-2">
      <p className="w-full text-sm">
        ลบหน้าโปรไฟล์ และชื่อกับอีเมลของบัญชีนี้ออกจากระบบ กู้คืนไม่ได้ และลิงก์เดิมจะเปิดไม่ได้อีก
      </p>
      <ErrorMessage text={state.error} />
      <Button type="submit" variant="outline" disabled={deleting}>
        {deleting ? "กำลังลบ…" : "ยืนยันลบบัญชี"}
      </Button>
      <Button type="button" variant="ghost" autoFocus disabled={deleting} onClick={() => setConfirming(false)}>
        ไม่ลบ
      </Button>
    </form>
  );
}
