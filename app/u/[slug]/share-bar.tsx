"use client";

import { useActionState, useState } from "react";
import { setSharing } from "@/app/actions";
import { ErrorMessage } from "@/app/error-message";
import { Button } from "@/components/ui/button";

async function change(accountId: string, shared: boolean): Promise<{ error?: string }> {
  try {
    return await setSharing(accountId, shared);
  } catch {
    return { error: "ระบบไม่ตอบกลับ ยังไม่แน่ใจว่าเปลี่ยนแล้วหรือไม่ โหลดหน้านี้ใหม่เพื่อตรวจ" };
  }
}

/** Only for the owner: says who can see the page, and changes it. */
export function ShareBar({ accountId, shared }: { accountId: string; shared: boolean }) {
  const [copied, setCopied] = useState<"yes" | "failed">();
  const [state, submit, saving] = useActionState(() => {
    setCopied(undefined);
    return change(accountId, !shared);
  }, {});

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <section aria-label="การแชร์" className="mb-6 grid gap-3">
      <form action={submit} className="flex flex-wrap items-center justify-between gap-3">
        <p role="status">
          {shared ? "แชร์อยู่ ทุกคนที่มีลิงก์เปิดดูได้" : "ส่วนตัว เฉพาะคุณที่เห็นหน้านี้"}
        </p>
        <div className="flex flex-wrap gap-2">
          {shared && (
            <Button type="button" onClick={copy}>
              คัดลอกลิงก์
            </Button>
          )}
          <Button type="submit" variant={shared ? "outline" : "default"} disabled={saving}>
            {saving ? "กำลังเปลี่ยน…" : shared ? "หยุดแชร์" : "แชร์หน้านี้"}
          </Button>
        </div>
      </form>
      {shared && copied && (
        <p role="status" className="text-sm text-muted-foreground">
          {copied === "yes" ? "คัดลอกแล้ว" : "คัดลอกไม่สำเร็จ คัดลอกจากแถบที่อยู่ของ browser แทน"}
        </p>
      )}
      <ErrorMessage text={state.error} />
    </section>
  );
}
