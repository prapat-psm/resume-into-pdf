import { extractTextItems, getDocumentProxy, type StructuredTextItem } from "unpdf";
import { splitJobTitle } from "./job-title";

/**
 * One line of a PDF. A heading can have space between its letters, "S E N I O R  D E V", which no keyword and no
 * person matches. The pieces that hold only a space tell by their width where a word really ends. When there are
 * none, only a known job title can be taken apart again.
 */
function lineText(items: StructuredTextItem[]): string {
  const text = items.map(({ str }) => str).join("");
  const parts = text.trim().split(/\s+/);
  if (parts.length < 4 || parts.some((part) => [...part].length > 1)) return text;

  const gaps = items.filter(({ str }) => str && !str.trim()).map(({ width }) => width);
  // Few gaps: they all end a word. Many: most of them only stand between two letters.
  const betweenLetters = gaps.length > parts.length / 3 ? gaps.sort((a, b) => a - b)[gaps.length >> 1] : 0;
  return items
    .map(({ str, width }) => (str.trim() ? str.replace(/\s/g, "") : width > betweenLetters * 2 ? " " : ""))
    .join("")
    .split(" ")
    .map(splitJobTitle)
    .join(" ");
}

export async function extractResumeText(bytes: Uint8Array): Promise<string> {
  const { items: pages } = await extractTextItems(await getDocumentProxy(bytes));
  const lines: string[] = [];
  for (const items of pages) {
    let line: StructuredTextItem[] = [];
    for (const item of items) {
      line.push(item);
      if (!item.hasEOL) continue;
      lines.push(lineText(line));
      line = [];
    }
    lines.push(lineText(line));
  }
  return lines
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}
