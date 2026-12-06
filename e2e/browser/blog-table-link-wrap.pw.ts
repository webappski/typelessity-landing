import { test, expect, type Page } from './fixtures';

// TYL phase 3 pass 3 (code-review CR-5, 26.11): a link inside a table cell of an article keeps its words whole.
// Cause (frame frames-phase2/after-a11-en-table-1-390-dark.png, after 38edb3a): the links of the article body carried `overflow-wrap: anywhere` (a URL printed as the text of its own link has no
// place to break and pushed the page sideways at 320 px). `anywhere` counts the soft break points into the min-content width of a box, `break-word` does not. The tables of an article are blocks
// that scroll inside their own box at 390 px (`display: block; overflow-x: auto`), and the anonymous table inside takes the width from min-content: with `anywhere` the cells of a table whose cell
// is a long quoted sentence inside a link were squeezed to the window and the words of the link were cut in the middle («recommen|ds», «engageme|nt», «conversatio|nal»); with `break-word` the column keeps
// its words and the box scrolls. The test reads the boxes of every word of every link in a cell of table 1 of the ten-tool comparison (A11, English): a word of letters that stands on two lines
// has two client rects. Hyphenated tokens («AI-powered») may break at the hyphen, by the browser's own rules, so a word is a run of letters, not a token between spaces.
// The same rule that keeps a URL from pushing the page sideways stays held by width-overflow.pw.ts at 320 and 390 (the meetergo article, the URL as the text of a link).

const ARTICLE = '/blog/best-ai-booking-widgets-2026';

async function brokenWordsInLinksOfTable(page: Page, index: number): Promise<{ words: number; broken: string[]; tableClient: number; docScroll: number; docClient: number }> {
  return page.evaluate((i) => {
    const table = document.querySelectorAll('.blog-post__body table')[i] as HTMLElement;
    let words = 0;
    const broken: string[] = [];
    for (const link of Array.from(table.querySelectorAll('td a'))) {
      const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const m of node.textContent!.matchAll(/\p{L}{3,}/gu)) {
          const range = document.createRange();
          range.setStart(node, m.index!);
          range.setEnd(node, m.index! + m[0].length);
          words++;
          if (range.getClientRects().length !== 1) broken.push(`${m[0]} (${range.getClientRects().length} lines)`);
        }
      }
    }
    return { words, broken, tableClient: table.parentElement!.clientWidth, docScroll: document.documentElement.scrollWidth, docClient: document.documentElement.clientWidth };
  }, index);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test(`[table-link-words-${scheme}] ${ARTICLE} @390: no word of a link in table 1 is cut across two lines, and the page is not wider than the window`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto(ARTICLE);
      await expect(page.locator('.blog-post__body table').first()).toBeVisible();
      await page.evaluate(async () => { await document.fonts.ready; });
      const r = await brokenWordsInLinksOfTable(page, 0);
      expect(r.words, 'words of links in the cells of table 1 were measured (a table that measures nothing proves nothing)').toBeGreaterThan(100);
      expect(r.broken, 'words of links in a cell that stand on two lines').toEqual([]);
      expect(r.docScroll, `the page scrolls sideways (scrollWidth ${r.docScroll}, clientWidth ${r.docClient})`).toBeLessThanOrEqual(r.docClient);
      // the table keeps to its column and scrolls inside its own box: the box is not wider than the window
      expect(r.tableClient, 'the frame of the table (the wrapper that scrolls since TYL-TBL-1)').toBeLessThanOrEqual(r.docClient);
    });
  });
}
