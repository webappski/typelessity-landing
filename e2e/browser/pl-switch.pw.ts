import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { test, expect, type Page } from './fixtures';
import { PL } from '../../src/app/i18n/translations.pl';

// TY-PL-SECTION C4b (test-design B1–B3, F1–F12): the language of a page and its pair, read in Chromium from the real SSR build.
// The node spec e2e/pl-section.spec.ts holds the bytes a crawler receives; this file holds what the browser does to the same
// head and shell when the visitor moves WITHOUT a reload, and what the three new surfaces look like (R64).
//   B1  a chain of client-side steps  /  →  footer «Polski»  →  /pl  →  first article  →  footer «English»  →  …  →  /pricing:
//       on every step ONE object — the language of <html>, the number of hreflang records, og:locale, the language the shell
//       declares of itself, and «no reload happened» (a marker set on the first page must survive the whole chain).
//   B2  a direct visit to /pl and to a Polish article: no page error, no NG0 (hydration) in the console.
//   B3  a campaign address /pl?utm_source=… is the page /pl, asked directly and reached by the router.
//   F1–F12 the R64 frames — one statement each, `[after-pl-<frame>-<width>-<theme>]`; PNGs when PLSW_FRAMES names a folder.
// Everything is inside test.describe('PL-SW') so that `heavy-run.sh … -g "PL-SW"` selects it (R72: the gate counts *.spec.* files, a *.pw.ts needs -g).

const ROOT = process.cwd();
const PL_DIR = join(ROOT, 'src/assets/content/blog/pl');
const EN_DIR = join(ROOT, 'src/assets/content/blog');
const FRAMES = process.env['PLSW_FRAMES'];

const slugsOf = (dir: string): string[] => readdirSync(dir).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/\.mdx$/, '')).sort();
const PL_SLUGS = slugsOf(PL_DIR);
const EN_SLUGS = slugsOf(EN_DIR);
const titleOf = (slug: string): string => String(matter(readFileSync(join(PL_DIR, `${slug}.mdx`), 'utf8')).data['title']);

const norm = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim();

interface HeadState {
  lang: string;
  alternates: number;
  ogLocale: string | null;
  shell: { skip: string | null; header: string | null; footer: string | null };
  spa: boolean;
}

/** The state of the head and of the shell of the page now shown. `spa` is true while the marker set on the first page is still there: the page was never reloaded. */
async function headState(page: Page): Promise<HeadState> {
  return page.evaluate(() => {
    const lang = (sel: string) => document.querySelector(sel)?.getAttribute('lang') ?? null;
    return {
      lang: document.documentElement.lang,
      alternates: document.querySelectorAll('link[rel="alternate"][hreflang]').length,
      ogLocale: document.querySelector('meta[property="og:locale"]')?.getAttribute('content') ?? null,
      shell: { skip: lang('.skip-link'), header: lang('header.vc-nav'), footer: lang('footer.vc-footer') },
      spa: (window as unknown as { __plswNav?: boolean }).__plswNav === true,
    };
  });
}

const ENGLISH_SHELL = { skip: null, header: null, footer: null };
const POLISH_PAGE_SHELL = { skip: 'en', header: 'en', footer: 'en' };

test.describe('PL-SW', () => {
  test('B1 client-side chain / → /pl → article → back to English → /pricing: the head and the shell follow every step, no reload', async ({ page }) => {
    expect(PL_SLUGS.length, 'the site has at least one Polish article').toBeGreaterThanOrEqual(1);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.evaluate(() => { (window as unknown as { __plswNav?: boolean }).__plswNav = true; });

    // 1. the English home page: its twin is the hub, so three records
    await expect.poll(() => headState(page)).toEqual({ lang: 'en', alternates: 3, ogLocale: 'en_US', shell: ENGLISH_SHELL, spa: true });

    // 2. the footer says «Polski»: the hub
    await page.locator('footer.vc-footer a[hreflang="pl"]').click();
    await page.waitForURL('**/pl');
    await expect.poll(() => headState(page)).toEqual({ lang: 'pl', alternates: 3, ogLocale: 'pl_PL', shell: POLISH_PAGE_SHELL, spa: true });

    // 3. the first card of the hub: a Polish article. Its twin exists only if the same slug is an English article too (read from disk, not typed)
    const card = page.locator('a.blog-row__link').first();
    const href = (await card.getAttribute('href')) ?? '';
    const slug = href.replace(/^\/pl\/blog\//, '');
    expect(href, 'the first card leads to a Polish article').toMatch(/^\/pl\/blog\/[^/]+$/);
    expect(PL_SLUGS, 'the card is one of the Polish files').toContain(slug);
    const twin = EN_SLUGS.includes(slug);
    await card.click();
    await page.waitForURL(`**${href}`);
    await expect.poll(() => headState(page)).toEqual({ lang: 'pl', alternates: twin ? 3 : 0, ogLocale: 'pl_PL', shell: POLISH_PAGE_SHELL, spa: true });

    // 4. the footer says «English»: the twin if there is one, else the English entrance
    const back = twin ? `/blog/${slug}` : '/';
    const sw = page.locator('footer.vc-footer a[hreflang="en"]');
    await expect(sw).toHaveAttribute('href', back);
    await sw.click();
    await page.waitForURL(`**${back}`);
    await expect.poll(() => headState(page)).toEqual({ lang: 'en', alternates: 3, ogLocale: 'en_US', shell: ENGLISH_SHELL, spa: true });

    // 5. the header, «Pricing»: a page with no twin names none, and the structured data of the blog is gone
    await page.locator('header.vc-nav nav[aria-label="Primary"]').getByRole('link', { name: 'Pricing', exact: true }).click();
    await page.waitForURL('**/pricing');
    await expect.poll(() => headState(page)).toEqual({ lang: 'en', alternates: 0, ogLocale: 'en_US', shell: ENGLISH_SHELL, spa: true });
    await expect(page.locator('#ld-blog, #ld-article'), 'no blog or article structured data on /pricing').toHaveCount(0);
  });

  test('B2 a direct visit to /pl and to a Polish article hydrates cleanly: no page error, no NG0', async ({ page }) => {
    const pageErrors: string[] = [];
    const ng: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => { if (/NG0\d+/.test(m.text())) ng.push(m.text()); });
    for (const path of ['/pl', `/pl/blog/${PL_SLUGS[0]}`]) await page.goto(path, { waitUntil: 'networkidle' });
    expect({ pageErrors, ng }).toEqual({ pageErrors: [], ng: [] });
  });

  test('B3 /pl?utm_source=test is the page /pl: asked directly and reached by the router', async ({ page }) => {
    await page.goto('/pl?utm_source=test', { waitUntil: 'networkidle' });
    const direct = await headState(page);
    expect({ lang: direct.lang, ogLocale: direct.ogLocale }).toEqual({ lang: 'pl', ogLocale: 'pl_PL' });

    // the router: from the English home page the address bar steps to /pl?utm_source=test (history API + popstate, the way a link of a campaign reaches a page that is already open)
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      (window as unknown as { __plswNav?: boolean }).__plswNav = true;
      history.pushState({}, '', '/pl?utm_source=test');
      window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
    });
    await expect.poll(async () => { const s = await headState(page); return { lang: s.lang, ogLocale: s.ogLocale, spa: s.spa }; }).toEqual({ lang: 'pl', ogLocale: 'pl_PL', spa: true });
  });

  // ── R64 frames: one statement per frame (`toEqual` of ONE state object), the theme is the luminance of the surface ──
  async function surfaceOf(page: Page): Promise<'light' | 'dark' | 'other'> {
    return page.evaluate(() => {
      const lum = (s: string) => { const m = s.match(/rgba?\(([^)]+)\)/); const a = m ? m[1]!.split(/[\s,/]+/).map(parseFloat) : [0, 0, 0]; const l = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * l(a[0]!) + 0.7152 * l(a[1]!) + 0.0722 * l(a[2]!); };
      const bg = [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor).find((c) => !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) ?? '';
      const v = lum(bg);
      return v > 0.8 ? 'light' : v < 0.1 ? 'dark' : 'other';
    });
  }
  const overflowX = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  async function shot(page: Page, name: string, fullPage: boolean): Promise<void> {
    if (!FRAMES) return;
    mkdirSync(FRAMES, { recursive: true });
    await page.screenshot({ path: join(FRAMES, `${name}.png`), fullPage });
  }

  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`frames ${scheme}`, () => {
      test.use({ colorScheme: scheme });
      for (const width of [390, 1440]) {
        const size = { width, height: width === 390 ? 844 : 900 };

        test(`[after-pl-hub-${width}-${scheme}] /pl: Polish page, ${scheme} surface, the hub h1, no sideways scroll, the footer offers English`, async ({ page }) => {
          await page.setViewportSize(size);
          await page.goto('/pl', { waitUntil: 'networkidle' });
          const state = {
            lang: await page.evaluate(() => document.documentElement.lang),
            surface: await surfaceOf(page),
            h1: norm(await page.locator('main h1').first().textContent()),
            overflowX: await overflowX(page),
            footerSwitch: await page.locator('footer.vc-footer a[hreflang]').evaluate((a) => ({ text: (a.textContent ?? '').trim(), href: a.getAttribute('href'), lang: a.getAttribute('lang') })),
            // TYL-PL-HUB-CONSENT: the data paragraph links /gdpr, the note links the Polish page for web developers (evaluateAll: none yet is an empty list, not a wait)
            dataLink: await page.locator('main [data-hub-data] a').evaluateAll((as) => as.map((a) => ({ text: (a.textContent ?? '').replace(/\s+/g, ' ').trim(), href: a.getAttribute('href') }))),
            webdevLink: await page.locator('main a[href="/pl/dla-tworcow-stron"]').evaluateAll((as) => as.map((a) => ({ text: (a.textContent ?? '').replace(/\s+/g, ' ').trim(), href: a.getAttribute('href') }))),
          };
          await shot(page, `after-pl-hub-${width}-${scheme}`, true);
          // TYL-PL-HUB-CONSENT, the gap (CRO P2, test-design F2; founder 2026-12-09: fix it in this push): the data paragraph is not the fourth step. The space between the last step and the paragraph is at least
          // the space the paragraphs of the page keep between them (the paragraph above the prices: `blog-row__desc` margin-bottom). Box edges, not text baselines; the `<ol>` has no margin or padding of its own.
          const gap = await page.locator('main [data-hub-data]').evaluate((p) => {
            const lastStep = p.previousElementSibling?.querySelector('li:last-of-type') ?? null;
            const prices = p.nextElementSibling;
            const own = p.getBoundingClientRect();
            return { above: lastStep ? own.top - lastStep.getBoundingClientRect().bottom : NaN, below: prices ? prices.getBoundingClientRect().top - own.bottom : NaN };
          });
          expect(Math.abs(gap.above - gap.below), `the space above the data paragraph is ${gap.above}px (last step to the paragraph), the space below it is ${gap.below}px (paragraph to the prices); they differ by more than 2px`).toBeLessThanOrEqual(2);
          expect(gap.below, 'the reference space (the paragraph above the prices) is not a real gap').toBeGreaterThan(0);
          expect(state).toEqual({
            lang: 'pl', surface: scheme, h1: norm(PL['hub.h1']), overflowX: false, footerSwitch: { text: 'English', href: '/', lang: 'en' },
            dataLink: [{ text: norm(PL['hub.data.link']), href: '/gdpr' }],
            webdevLink: [{ text: norm(PL['hub.note.link']), href: '/pl/dla-tworcow-stron' }],
          });
        });

        test(`[after-pl-post-${width}-${scheme}] /pl/blog/<first article>: Polish page, ${scheme} surface, the title of the file as h1, back to /pl, no English month, no sideways scroll`, async ({ page }) => {
          await page.setViewportSize(size);
          const slug = PL_SLUGS[0]!;
          await page.goto(`/pl/blog/${slug}`, { waitUntil: 'networkidle' });
          const state = {
            lang: await page.evaluate(() => document.documentElement.lang),
            surface: await surfaceOf(page),
            h1: norm(await page.locator('main h1').first().textContent()),
            back: await page.locator('a.blog-post__back').first().getAttribute('href'),
            englishMonth: await page.evaluate(() => /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/.test(Array.from(document.querySelectorAll('main time')).map((t) => t.textContent ?? '').join(' '))),
            overflowX: await overflowX(page),
          };
          await shot(page, `after-pl-post-${width}-${scheme}`, true);
          expect(state).toEqual({ lang: 'pl', surface: scheme, h1: norm(titleOf(slug)), back: '/pl', englishMonth: false, overflowX: false });
        });

        test(`[after-pl-footer-${width}-${scheme}] /pricing footer: English page, ${scheme} surface, the line «Polski» has the style of its sibling`, async ({ page }) => {
          await page.setViewportSize(size);
          await page.goto('/pricing', { waitUntil: 'networkidle' });
          const footer = page.locator('footer.vc-footer');
          await footer.scrollIntoViewIfNeeded();
          // the picture first: a footer without the line (the code before C4) is still drawn, and the statement below is what fails
          if (FRAMES) { mkdirSync(FRAMES, { recursive: true }); await footer.screenshot({ path: join(FRAMES, `after-pl-footer-${width}-${scheme}.png`) }); }
          const link = footer.locator('a[hreflang="pl"]');
          const state = {
            lang: await page.evaluate(() => document.documentElement.lang),
            surface: await surfaceOf(page),
            switch: await link.evaluate((a) => ({ text: (a.textContent ?? '').trim(), href: a.getAttribute('href'), lang: a.getAttribute('lang'), hreflang: a.getAttribute('hreflang') })),
            sameStyleAsSibling: await link.evaluate((a) => {
              const own = getComputedStyle(a);
              const sib = getComputedStyle(a.closest('ul')!.querySelector('li:first-child a')!);
              return own.color === sib.color && own.fontSize === sib.fontSize && own.fontWeight === sib.fontWeight;
            }),
          };
          expect(state).toEqual({ lang: 'en', surface: scheme, switch: { text: 'Polski', href: '/pl', lang: 'pl', hreflang: 'pl' }, sameStyleAsSibling: true });
        });
      }
    });
  }
});
