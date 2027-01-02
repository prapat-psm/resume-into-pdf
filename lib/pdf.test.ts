import { PDFDocument, type PDFPage, StandardFonts, setCharacterSpacing } from "pdf-lib";
import { expect, it } from "vitest";
import { makePdf } from "@/test/make-pdf";
import { extractResumeText } from "./pdf";

async function read(draw: (page: PDFPage) => void) {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  page.setFont(await doc.embedFont(StandardFonts.Helvetica));
  page.setFontSize(12);
  draw(page);
  return extractResumeText(await doc.save());
}

it("reads one line of text per line", async () => {
  expect(await extractResumeText(await makePdf(["Jane Doe", "C, R and Go"]))).toBe("Jane Doe\nC, R and Go");
});

// Designers often put space between the letters of a heading. Each tool stores that in its own way.
it("joins letters that were typed with spaces between them", async () => {
  const text = await read((page) => page.drawText("S E N I O R  F R O N T E N D  D E V E L O P E R", { x: 50, y: 700 }));
  expect(text).toBe("SENIOR FRONTEND DEVELOPER");
});

// pdf.js makes every gap one space here, so nothing tells where the first name ends. The user can add the space.
it("joins the letters of a name into one word when the PDF does not say where a word ends", async () => {
  expect(await read((page) => page.drawText("J A N E  D O E", { x: 50, y: 700 }))).toBe("JANEDOE");
});

it("joins letters that the font setting pulls apart", async () => {
  const text = await read((page) => {
    page.pushOperators(setCharacterSpacing(5));
    page.drawText("PRAPAT DOE", { x: 50, y: 700, size: 30 });
    page.drawText("SENIOR FRONTEND DEVELOPER", { x: 50, y: 640 });
  });
  expect(text).toBe("PRAPAT DOE\nSENIOR FRONTEND DEVELOPER");
});

it("joins letters that were placed one by one", async () => {
  const text = await read((page) => {
    let x = 50;
    for (const letter of "SENIOR FRONTEND DEVELOPER") {
      if (letter !== " ") page.drawText(letter, { x, y: 700 });
      x += letter === " " ? 14 : 16;
    }
  });
  expect(text).toBe("SENIOR FRONTEND DEVELOPER");
});

it("takes a job title apart at its longest words", async () => {
  const text = await read((page) => page.drawText("S Y S T E M S  E N G I N E E R", { x: 50, y: 700 }));
  expect(text).toBe("SYSTEMS ENGINEER");
});

it("does not join a short list of one letter names", async () => {
  expect(await extractResumeText(await makePdf(["C R"]))).toBe("C R");
});
