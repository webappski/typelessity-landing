import { test, expect, type Page } from './fixtures';
import { PL } from '../../src/app/i18n/translations.pl';
import { EN } from '../../src/app/i18n/translations.en';

// TYL phase 3 (CRO H1, 26.11) + stage 2a: on the Polish surfaces the line «Konto w portalu Webappski …» stands right under the ORANGE button, with no other button between them.
// The Polish label of the second button is long: the two buttons need about 524 px of row, so they wrap into two rows when the block is narrower than that (about 570 px of viewport and under),
// and the old rule (order 2, column only from 380px) put the line under the second button. The fix is the `&:lang(pl)` column from 700px down in pl-hub.component.scss and blog-post.component.scss.
//
// One statement per page and width, in both themes (the theme does not move a box, but the frames are shot in dark and the contract is the same, R64):
//   (1) no part of the second button stands in the vertical band between the bottom of the orange button and the top of the line (unrounded boxes, 1 px of tolerance);
//   (2) the line is below the orange button and 0 to 32 px from it (the bound of cta-note.pw.ts);
//   (3) neither button is cut by the viewport, and the page does not scroll sideways.
// On the phones (390, 430) the Polish buttons are stacked, so the line is also closer to the orange button than the second button is. From 820 px the buttons stand in one row and the line is under both.
// 480 to 700 px: stacked (the CSS column), 700 is the edge where the column stops. The English article keeps the row of C1 («Get it free / See how it works» in one row at 390 and 430, the line under both)
// and the column of C1 at 380 px and under (the line between the buttons): the Polish rule is `:lang(pl)`, English is not touched.
// Mutants (kept in the report, not in the tree): (a) remove both `&:lang(pl)` blocks → red on every Polish page at 390, 430, 480, 560; (b) the column from 500px instead of 700px → red at 560 (the buttons wrap there).
// Wrapped in describe('PL-CTA-NOTE') so that `heavy-run.sh … -g "PL-CTA-NOTE"` selects it (a *.pw.ts needs -g).

const PL_PAGES = [
  { path: '/pl', block: '[data-hub-cta]', tag: 'hub' },
  { path: '/pl/blog/typelessity-vs-velaro', block: '[data-article-cta]', tag: 'article' },
];
const PL_WIDTHS = [390, 430, 480, 560, 700, 820, 1440];
const EN_PATH = '/blog/typelessity-vs-velaro';
const EN_WIDTHS = [380, 390, 430, 1440];

interface Geometry {
  noteText: string;
  /** Gap between the bottom of the orange button and the top of the line. */
  toNote: number;
  /** Gap between the bottom of the orange button and the top of the second button (negative or 0 when it stands in the same row). */
  toSecondary: number;
  /** Part of the second button lies strictly between the orange button and the line. */
  secondaryBetween: boolean;
  noteBelowPrimary: boolean;
  sameRow: boolean;
  noteBelowBoth: boolean;
  /** Both buttons and the line are inside the viewport. */
  inside: boolean;
  scroll: number;
  client: number;
}

async function geometry(page: Page, block: string): Promise<Geometry> {
  return page.evaluate((sel) => {
    const root = document.querySelector<HTMLElement>(sel)!;
    const rect = (e: Element) => e.getBoundingClientRect();
    const primary = root.querySelector<HTMLElement>('a.vc-btn-primary')!;
    const secondary = root.querySelector<HTMLElement>('a.vc-btn-ghost')!;
    const note = root.querySelector<HTMLElement>('.vc-cta-note')!;
    const p = rect(primary), s = rect(secondary), n = rect(note);
    const vw = document.documentElement.clientWidth;
    return {
      noteText: (note.textContent ?? '').trim(),
      toNote: Math.round(n.top - p.bottom),
      toSecondary: Math.round(s.top - p.bottom),
      secondaryBetween: s.bottom > p.bottom + 1 && s.top < n.top - 1,
      noteBelowPrimary: n.top >= p.bottom - 1,
      sameRow: Math.abs(s.top - p.top) <= 1,
      noteBelowBoth: n.top >= Math.max(p.bottom, s.bottom) - 1,
      inside: [p, s, n].every((r) => r.left >= 0 && r.right <= vw),
      scroll: document.documentElement.scrollWidth,
      client: vw,
    };
  }, block);
}

function expectLineUnderOrange(g: Geometry) {
  expect(g.noteBelowPrimary, 'the line is below the orange button').toBe(true);
  expect(g.secondaryBetween, 'the second button does not stand between the orange button and the line').toBe(false);
  expect(g.toNote, 'the gap from the orange button to the line, px').toBeGreaterThanOrEqual(-1);
  expect(g.toNote, 'the gap from the orange button to the line, px').toBeLessThanOrEqual(32);
  expect(g.inside, 'both buttons and the line are inside the viewport').toBe(true);
  expect(g.scroll, 'no horizontal scroll').toBeLessThanOrEqual(g.client);
}

test.describe('PL-CTA-NOTE', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`${scheme} system theme`, () => {
      test.use({ colorScheme: scheme });

      for (const width of PL_WIDTHS) {
        for (const { path, block, tag } of PL_PAGES) {
          test(`[after-pl-cta-note-${tag}-${width}-${scheme}] ${path} at ${width}px: the line stands right under the orange button, no other button between them`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.goto(path);
            await page.locator(block).scrollIntoViewIfNeeded();
            const g = await geometry(page, block);
            expect(g.noteText).toBe(PL['blog.cta.note']);
            expectLineUnderOrange(g);
            if (width <= 430) {
              // the phones: stacked, the line is closer to the orange button than the second button is
              expect(g.toNote, 'the line is closer to the orange button than the second button is').toBeLessThan(g.toSecondary);
            }
            if (width >= 820) {
              // the row fits: the two buttons stand side by side and the line is under both
              expect(g.sameRow, 'the two buttons stand in one row').toBe(true);
              expect(g.noteBelowBoth, 'the line is under both buttons').toBe(true);
            }
          });
        }
      }

      for (const width of EN_WIDTHS) {
        test(`[after-en-cta-note-article-${width}-${scheme}] ${EN_PATH} at ${width}px: the English row of C1 is untouched (row from 381px, the line under both; column at 380px and under, the line under the orange button)`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(EN_PATH);
          await page.locator('[data-article-cta]').scrollIntoViewIfNeeded();
          const g = await geometry(page, '[data-article-cta]');
          expect(g.noteText).toBe(EN['blog.cta.note']);
          expectLineUnderOrange(g);
          if (width > 380) {
            expect(g.sameRow, '«Get it free» and «See how it works» stand in one row').toBe(true);
            expect(g.noteBelowBoth, 'the line is under both buttons').toBe(true);
          } else {
            // C1 (27.10): at 380px and under the buttons are a column with the line between them
            expect(g.sameRow, 'at 380px and under the buttons are a column').toBe(false);
            expect(g.toNote, 'the line is closer to the orange button than the second button is').toBeLessThan(g.toSecondary);
          }
        });
      }
    });
  }
});
