// «Typelessity» means «without typing». A browser translator does not know that and turns it into «atypicality», so every visible mention of
// the name is marked translate="no" (founder 10.12.2026). This module is the one definition of that mark: the article renderer, the template
// pipe and the guards (e2e/name-mark.ts) all read it from here. It has no imports, so a node test loads it as it is.

export const MARK_OPEN = '<span translate="no">';
export const MARK_CLOSE = '</span>';

/** An inserted mark in rendered HTML: a span whose only attributes are translate="no" and the style-scoping ones Angular prints. */
export const MARK_RE = /<span(?=[^>]*\stranslate="no")(?:\s+(?:translate="no"|_ngcontent-[\w-]+=""))+\s*>([^<]*)<\/span>/g;

export const unmarkName = (html: string): string => html.replace(MARK_RE, '$1');

export const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const NAME = /typelessity/i;
/** What ends a word: white space (a non-breaking one too) and the two ways HTML source writes it. */
const SEPARATOR = /(\s|&nbsp;|&#160;)/;

/** Marks each whole word that contains the name. The input is HTML text without tags, already escaped. */
export function markNameInText(escaped: string): string {
  return escaped
    .split(SEPARATOR)
    .map((part, i) => (i % 2 === 0 && NAME.test(part) ? MARK_OPEN + part + MARK_CLOSE : part))
    .join('');
}

/** A comment, a script or style block with its content, or one tag; the rest of the string is text. */
const MARKUP = /(<!--[\s\S]*?-->|<(?:script|style)\b[\s\S]*?<\/(?:script|style)\s*>|<\/?[a-zA-Z][^\s/>]*(?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>`]+))?)*\s*\/?>)/;
const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
const OFF = /\stranslate\s*=\s*(["']?)no\1(?=[\s/>])/i;

/** Marks the name in the text between the tags of an HTML fragment. Code samples and elements already closed to translation are left as they are. */
export function markNameInHtml(html: string): string {
  /** The open tags, all of one name, that keep us inside a skipped element. */
  const skipped: string[] = [];
  return html
    .split(MARKUP)
    .map((part, i) => {
      if (i % 2 === 0) return skipped.length ? part : markNameInText(part);
      const tag = /^<(\/?)([a-zA-Z][^\s/>]*)/.exec(part);
      if (!tag || /^<(?:script|style)\b/i.test(part)) return part;
      const [, closing, rawName] = tag;
      const name = rawName.toLowerCase();
      if (closing) {
        if (skipped[0] === name) skipped.pop();
      } else if (!VOID.test(name) && !part.endsWith('/>') && (skipped.length ? skipped[0] === name : name === 'code' || name === 'pre' || OFF.test(part))) {
        skipped.push(name);
      }
      return part;
    })
    .join('');
}
