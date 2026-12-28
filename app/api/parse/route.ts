import { parseResume } from "@/lib/parse";
import { extractResumeText } from "@/lib/pdf";

const MAX_BYTES = 4 * 1024 * 1024;

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(req: Request): Promise<Response> {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("กรุณาเลือกไฟล์ PDF", 400);
  if (file.size > MAX_BYTES) return fail("ไฟล์ใหญ่เกิน 4 MB", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  // The file name can lie, the first bytes cannot.
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") return fail("ไฟล์นี้ไม่ใช่ PDF", 400);

  const text = await extractResumeText(bytes).catch(() => "");
  if (!text.trim()) {
    return fail("อ่านข้อความจาก PDF ไม่ได้ ไฟล์อาจเป็นภาพสแกน ลองส่งออก PDF จาก Word หรือ Google Docs", 422);
  }
  return Response.json(parseResume(text));
}
