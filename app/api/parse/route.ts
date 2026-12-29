import { getUserId } from "@/lib/auth";
import { parseResume } from "@/lib/parse";
import { extractResumeText } from "@/lib/pdf";
import { MAX_PDF_BYTES, PDF_TOO_LARGE } from "@/lib/upload-limit";

const FORM_OVERHEAD = 64 * 1024;

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function POST(req: Request): Promise<Response> {
  // Before reading the body, so a stranger cannot make the server parse files.
  if (!(await getUserId())) return fail("กรุณาเข้าสู่ระบบก่อน", 401);

  // By its length first, so a huge upload is never held in memory.
  if (Number(req.headers.get("content-length")) > MAX_PDF_BYTES + FORM_OVERHEAD) return fail(PDF_TOO_LARGE, 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("กรุณาเลือกไฟล์ PDF", 400);
  if (file.size > MAX_PDF_BYTES) return fail(PDF_TOO_LARGE, 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  // The file name can lie, the first bytes cannot.
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") return fail("ไฟล์นี้ไม่ใช่ PDF", 400);

  const text = await extractResumeText(bytes).catch(() => "");
  if (!text.trim()) {
    return fail("อ่านข้อความจาก PDF ไม่ได้ ไฟล์อาจเป็นภาพสแกน ลองส่งออก PDF จาก Word หรือ Google Docs", 422);
  }
  return Response.json(parseResume(text));
}
