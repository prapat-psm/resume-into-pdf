import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-20">
      <h1 className="text-3xl font-semibold">ไม่พบหน้านี้</h1>
      <p className="mt-3 mb-6 text-muted-foreground">ลิงก์อาจพิมพ์ผิด หรือหน้าโปรไฟล์นี้ยังไม่ถูกสร้าง</p>
      <Button asChild size="lg">
        <Link href="/">สร้างหน้าโปรไฟล์ใหม่</Link>
      </Button>
    </main>
  );
}
