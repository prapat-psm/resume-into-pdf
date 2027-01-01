"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-4xl px-5 py-20">
      <h1 className="text-3xl font-semibold">เปิดหน้านี้ไม่ได้ชั่วคราว</h1>
      <p className="mt-3 mb-6 text-muted-foreground">ข้อมูลที่บันทึกไว้ไม่ได้หายไป ลองใหม่อีกครั้ง</p>
      <Button size="lg" onClick={retry}>
        ลองใหม่
      </Button>
    </main>
  );
}
