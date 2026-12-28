import { PDFDocument, StandardFonts } from "pdf-lib";

/** One page, one line of text per item. An empty list gives a page with no text, like a scan. */
export async function makePdf(lines: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  lines.forEach((line, index) => {
    page.drawText(line, { x: 50, y: page.getHeight() - 50 - index * 20, size: 12, font });
  });
  return doc.save();
}
