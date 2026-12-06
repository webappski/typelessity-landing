import { test, expect, type Page } from './fixtures';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { BLOG_POSTS } from '../../src/app/lib/blog-manifest.generated';
import { BLOG_POSTS_PL } from '../../src/app/lib/blog-manifest.pl.generated';

// TYL-TBL-1 (Q1205-1, FL-TBL-1, founder 05.12 «Растянуть»): a table of an article fills the frame of the article.
// Cause: `table { display: block; overflow-x: auto; width: 100% }` — the rows lie in an anonymous table box that is as wide as its content, so the
// frame (border, background) was 678 px wide while the grey header row and the stripes ended at 590 px; the four tariff tables of the blog
// (the overview article, anny, sitespeakai, housecall-pro) showed a blank strip on the right at 1440 px. The fix puts the frame and the scroll on a
// wrapper `div.md-table-wrap` and lets the table be `display: table; width: 100%`.
// The spec asks the page, not a class name: the frame is the element with `overflow-x: auto` among the table and its parent, so on the old code it
// measures the table itself and goes red on geometry only. For every table of every article (EN and PL, the count is taken from the manifests, not typed):
//   (A) the frame has the width of the column of the article;
//   (B) with the frame scrolled to the end, the right edge of the last header cell is the inner right edge of the frame, and the header row is at least as wide
//       as the inside of the frame (the old code: 590 of 678);
//   (C) every cell of every row has the left and right edge of its header cell (the columns of the head and the body do not part);
//   (D) the page is not wider than the window.
// On 390 px no table is narrow (the tariff tables scroll inside their frame, 497 > 352), so there the spec is a guard: the frame scrolls, the page does not.
// Frames for the founder (before/after): `TBL_FRAMES=<folder> npx playwright test ... -g table-fill` writes them; without the variable nothing is written.

const FRAMES = process.env['TBL_FRAMES'];
const OVERVIEW = 'what-does-an-ai-booking-widget-do-2026';
const TABLES_IN = (body: string): number => (body.match(/<table[\s>]/g) ?? []).length;
const ARTICLES = [
  ...BLOG_POSTS.map((p) => ({ path: `/blog/${p.slug}`, slug: p.slug, tables: TABLES_IN(p.body) })),
  ...BLOG_POSTS_PL.map((p) => ({ path: `/pl/blog/${p.slug}`, slug: `pl-${p.slug}`, tables: TABLES_IN(p.body) })),
].filter((a) => a.tables > 0);

// extra frames of the after-state (founder looks at them before the commit): [slug, table number from 1]
const EXTRA_FRAMES: [string, number][] = [
  ['typelessity-vs-anny', 3],
  ['typelessity-vs-sitespeakai', 3],
  ['typelessity-vs-housecall-pro', 3],
  ['best-ai-booking-widgets-2026', 1],
];

type Measured = { tables: number; problems: string[] };

async function measure(page: Page, where: string): Promise<Measured> {
  return page.evaluate((label) => {
    const r1 = (n: number) => Math.round(n * 10) / 10;
    const problems: string[] = [];
    const tables = Array.from(document.querySelectorAll<HTMLElement>('.blog-post__body table'));
    tables.forEach((table, i) => {
      const at = `${label} table ${i + 1}`;
      const parent = table.parentElement!;
      const scrolls = (el: HTMLElement) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowX);
      const box = scrolls(parent) ? parent : table;
      const column = box.parentElement!.getBoundingClientRect();
      box.scrollLeft = box.scrollWidth;
      const b = box.getBoundingClientRect();
      // (A)
      if (Math.abs(b.left - column.left) > 0.5 || Math.abs(b.right - column.right) > 0.5) problems.push(`${at}: (A) the frame ${r1(b.left)}..${r1(b.right)} is not the column ${r1(column.left)}..${r1(column.right)}`);
      // (B)
      const headRow = table.querySelector('thead tr') as HTMLElement | null;
      const lastTh = headRow?.lastElementChild as HTMLElement | null;
      if (!headRow || !lastTh) { problems.push(`${at}: no header row`); return; }
      const innerRight = b.right - parseFloat(getComputedStyle(box).borderRightWidth);
      const gap = innerRight - lastTh.getBoundingClientRect().right;
      if (Math.abs(gap) > 0.5) problems.push(`${at}: (B) the last header cell ends ${r1(gap)} px before the inner right edge of the frame`);
      if (headRow.getBoundingClientRect().width < box.clientWidth - 0.5) problems.push(`${at}: (B) the header row is ${r1(headRow.getBoundingClientRect().width)} px, the inside of the frame ${box.clientWidth}`);
      // (C)
      const ths = Array.from(headRow.children) as HTMLElement[];
      table.querySelectorAll('tbody tr').forEach((tr, ri) => {
        const cells = Array.from(tr.children) as HTMLElement[];
        if (cells.some((c) => (c as HTMLTableCellElement).colSpan > 1)) return; // a row that spans the columns (the legend row of table 1 of the ten-tool comparison) has no columns to compare
        if (cells.length !== ths.length) { problems.push(`${at} row ${ri + 1}: ${cells.length} cells under ${ths.length} header cells`); return; }
        cells.forEach((cell, ci) => {
          const c = cell.getBoundingClientRect();
          const h = ths[ci]!.getBoundingClientRect();
          if (Math.abs(c.left - h.left) > 0.5 || Math.abs(c.right - h.right) > 0.5) problems.push(`${at} row ${ri + 1} column ${ci + 1}: (C) cell ${r1(c.left)}..${r1(c.right)}, header cell ${r1(h.left)}..${r1(h.right)}`);
        });
      });
      box.scrollLeft = 0;
    });
    // (D)
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth) problems.push(`${label}: (D) the page scrolls sideways (scrollWidth ${doc.scrollWidth}, clientWidth ${doc.clientWidth})`);
    return { tables: tables.length, problems };
  }, where);
}

async function open(page: Page, path: string, expected: number): Promise<void> {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.blog-post__body table'), `${path}: tables on the page`).toHaveCount(expected, { timeout: 20_000 });
  await page.evaluate(async () => { await document.fonts.ready; });
}

// the table brought to the middle of the window, then the window is photographed (the sticky header stays in the frame, as a reader sees it)
async function frame(page: Page, name: string, tableNumber: number): Promise<void> {
  if (!FRAMES) return;
  mkdirSync(FRAMES, { recursive: true });
  await page.evaluate((n) => {
    const t = document.querySelectorAll<HTMLElement>('.blog-post__body table')[n - 1]!;
    const parent = t.parentElement!;
    // the site scrolls smoothly: an instant jump, then the frame, or the picture is taken on the way (the first frames showed the top of the article)
    document.documentElement.style.scrollBehavior = 'auto';
    (['auto', 'scroll'].includes(getComputedStyle(parent).overflowX) ? parent : t).scrollIntoView({ block: 'center', behavior: 'instant' });
  }, tableNumber);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(FRAMES, `${name}.png`) });
}

for (const width of [1440, 390] as const) {
  test(`[table-fill-${width}-light] ${width} px, light: every table of every article (EN and PL) fills the frame, its columns hold, the page does not scroll sideways`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height: 900 });
    let seen = 0;
    const problems: string[] = [];
    for (const a of ARTICLES) {
      await open(page, a.path, a.tables);
      const m = await measure(page, a.path);
      seen += m.tables;
      problems.push(...m.problems);
      for (const [slug, n] of EXTRA_FRAMES) if (a.slug === slug) await frame(page, `${slug}-table${n}-${width}-light`, n);
    }
    expect(seen, 'tables measured (the count of `<table` in the files of the articles; a spec that measures nothing proves nothing)').toBe(ARTICLES.reduce((s, a) => s + a.tables, 0));
    expect(seen).toBeGreaterThan(30);
    expect(problems).toEqual([]);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`${scheme} theme`, () => {
      test.use({ colorScheme: scheme });
      test(`[table-fill-overview-${width}-${scheme}] ${width} px, ${scheme}: the tables of the overview article fill the frame`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const a = ARTICLES.find((x) => x.slug === OVERVIEW)!;
        expect(a.tables, 'the overview article has its two tables').toBe(2);
        await open(page, a.path, a.tables);
        const m = await measure(page, a.path);
        await frame(page, `overview-table2-${width}-${scheme}`, 2); // the frame is taken before the verdict: the «before» frames are made on the red code
        expect(m.tables).toBe(2);
        expect(m.problems).toEqual([]);
      });
    });
  }
}
