import { Renderer, type Tokens } from 'marked';
import { markNameInHtml, markNameInText } from './name-mark';

// The custom renderer of the site's markdown, kept apart from site-markdown.ts so that a node test renders every article with the very
// renderer the pages use (TYL-NAME-NOTRANSLATE, test-design G5). It imports `marked` and the mark of the name, never Angular or ngx-markdown.
// `markName: false` renders the same HTML without the mark, for the test that compares the two.
export function buildRenderer({ markName = true }: { markName?: boolean } = {}): Renderer {
  const renderer = new Renderer();

  const stripTags = (html: string): string =>
    html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();

  // Marked v9+ uses token-based renderer. Build the entire table here:
  //   - wrap in <div class="md-table-wrap"> for scrollable container
  //   - tag each <td> with data-label="<column header text>" for mobile cards
  renderer.table = function (token: Tokens.Table): string {
    const headers = token.header.map((h) => stripTags(h.text));
    const headerHtml = token.header
      .map((h) => `<th>${this.parser.parseInline(h.tokens)}</th>`)
      .join('');
    const rowsHtml = token.rows
      .map((row) => {
        const cells = row
          .map((cell, i) => {
            const inner = this.parser.parseInline(cell.tokens);
            const label = headers[i] ?? '';
            const labelAttr = label
              ? ` data-label="${label.replace(/"/g, '&quot;')}"`
              : '';
            return `<td${labelAttr}>${inner}</td>`;
          })
          .join('');
        return `<tr>${cells}</tr>`;
      })
      .join('');
    return `<div class="md-table-wrap"><table><thead><tr>${headerHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
  };

  // The tables of the articles are written as raw HTML in the .mdx files, and marked 17 hands each one over as a single html token, so
  // `renderer.table` above never runs for them (TYL-TBL-1, FL-TBL-1). The same wrapper goes round every `<table>…</table>` of such a token:
  // the frame and the horizontal scroll live on the wrapper, and the table inside is a real table that fills it.
  renderer.html = function (token: Tokens.HTML | Tokens.Tag): string {
    const html = token.text.replace(/<table[\s>][\s\S]*?<\/table>/g, (table) => `<div class="md-table-wrap">${table}</div>`);
    return markName ? markNameInHtml(html) : html;
  };

  // The name in running text. Only a leaf is marked: a token with children renders them through this same method, and `escaped` is the
  // text inside a raw <code>, <pre>, <kbd> or <script> tag of the markdown, a code sample. Code spans, code blocks, link addresses and the
  // alt of an image never come through here.
  const plainText = renderer.text;
  renderer.text = function (token: Tokens.Text | Tokens.Escape): string {
    const out = plainText.call(this, token);
    const leaf = !('tokens' in token && token.tokens) && !('escaped' in token && token.escaped);
    return markName && leaf ? markNameInText(out) : out;
  };

  return renderer;
}
