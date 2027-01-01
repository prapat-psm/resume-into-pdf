/**
 * Many Thai PDFs store shifted vowels and tone marks as private use characters
 * U+F700 to U+F71A, an old font convention. This lists the real character for each, in order.
 */
const PRIVATE_USE_THAI =
  "\u0E10\u0E34\u0E35\u0E36\u0E37\u0E48\u0E49\u0E4A\u0E4B\u0E4C\u0E48\u0E49\u0E4A\u0E4B" +
  "\u0E4C\u0E0D\u0E31\u0E4D\u0E47\u0E48\u0E49\u0E4A\u0E4B\u0E4C\u0E38\u0E39\u0E3A";

/** Everything in Unicode's control group, except tab, new line and carriage return. */
export const CONTROL = /(?![\t\n\r])\p{Cc}/gu;

/** Turns text extracted from a PDF back into what a person would type. */
export function repairThai(text: string): string {
  return (
    text
      // Invisible control characters, except tab and new line. Postgres refuses to store a NUL.
      .replace(CONTROL, "")
      // Zero-width spaces mark Thai word breaks and hide a match.
      .replace(/\u200B/g, "")
      .replace(/[\uF700-\uF71A]/g, (char) => PRIVATE_USE_THAI[char.charCodeAt(0) - 0xf700])
      // Tone mark before its vowel: put the vowel first.
      .replace(/([\u0E48-\u0E4C])([\u0E31\u0E34-\u0E3A])/g, "$2$1")
      // ำ split in two, with any tone mark between the halves.
      .replace(/\u0E4D([\u0E48-\u0E4B]?)\u0E32/g, "$1\u0E33")
  );
}

/** For comparing only: tone marks are often mistyped, so leave them out. */
export function foldThai(text: string): string {
  return repairThai(text).replace(/[\u0E48-\u0E4C]/g, "");
}
