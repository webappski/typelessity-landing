// The K1 rule of TY-INSTALL (founder 26.10: the site is told about its config BEFORE the two lines), one definition for the two
// readers: install-config-first.spec.ts (the bytes of every page) and browser/install-and-how.pw.ts (the drawn /install).

/** The sentence around «two lines», «2 lines» or «two-line»: up to 80 characters on each side, stopping at a full stop or a tag. */
export const TWO_LINES = /[^.<>]{0,80}\b(?:two|2)[ -]lines?\b[^.<>]{0,80}/gi;

/** Every «two lines» sentence that does not carry the word «config» (not «configuration»). */
export function twoLinesWithoutConfig(body: string): string[] {
  return [...body.matchAll(TWO_LINES)].map((m) => m[0].trim()).filter((s) => !/\bconfig\b/i.test(s));
}

/** Every «two lines» sentence of a text as a reader sees it (innerText: a line is a block) in which «config» does not stand before it. */
export function twoLinesNotAfterConfig(text: string): string[] {
  return text.split(/[.!?\n]/).filter((sentence) => {
    const at = sentence.search(/\b(?:two|2)[ -]lines?\b/i);
    return at >= 0 && !/\bconfig\b/i.test(sentence.slice(0, at));
  }).map((s) => s.trim());
}
