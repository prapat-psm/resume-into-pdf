import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-20">
      <h1 className="text-3xl font-semibold">ไม่พบหน้านี้</h1>
      <p className="mt-3 mb-6 text-muted-foreground">ลิงก์อาจพิมพ์ผิด หรือเจ้าของไม่ได้แชร์หน้านี้ ถ้าเป็นหน้าของคุณ ให้เข้าสู่ระบบที่หน้าแรกก่อน</p>
      <Button asChild size="lg">
        <Link href="/">สร้างหน้าโปรไฟล์ใหม่</Link>
      </Button>
    </main>
  );
}
