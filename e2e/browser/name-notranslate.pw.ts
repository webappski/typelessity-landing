import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from './fixtures';
import { MARK_RE, OFF } from '../name-mark';

// TYL-NAME-NOTRANSLATE (test-design P1–P3): the name «Typelessity» read in Chromium from the real SSR build. Chrome's own translation mode
// (`HTMLElement.translate`) is the contract between our DOM and its translator; the node spec e2e/name-notranslate.spec.ts holds the bytes.
//   P1  hydration keeps the marks: the same number of elements closed to translation and the same text of <main> before and after the scripts run.
//   P2  every page: no text with the name is open to translation, and an inserted mark looks like the text around it (inline, no box, no flex parent).
//   P3  the drop cap of the four articles whose paragraph starts with the name is the same with and without the mark.
// Titles start with «NAME-NT» so that `heavy-run.sh … -g "NAME-NT"` selects them.

const DIST = join(process.cwd(), 'dist/typelessity-landing/browser');
const ALL_PAGES = (readdirSync(DIST, { recursive: true }) as string[])
  .filter((f) => f.endsWith('index.html') || f === '404.html')
  .sort()
  .map((f) => (f === '404.html' ? '/no-such-page-name-nt' : `/${f.replace(/index\.html$/, '').replace(/\/$/, '')}`));

const HYDRATION_PAGES = ['/', '/faq', '/pl', '/about', '/blog/typelessity-vs-anny'];
const DROP_CAP_PAGES = [
  '/blog/best-ai-booking-widgets-2026',
  '/blog/what-does-an-ai-booking-widget-do-2026',
  '/blog/which-booking-widget-for-your-website-2026',
  '/pl/blog/best-ai-booking-widgets-2026',
];

async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => !document.querySelector('[ngh]'));
}

interface Seen { named: number; open: string[]; marks: number; boxed: string[] }

/** What Chrome says about the page now shown. */
function inspect(page: Page): Promise<Seen> {
  return page.evaluate(({ markSource, off }) => {
    const name = /typelessity/i;
    const open: string[] = [];
    let named = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || !name.test(node.textContent ?? '') || parent.closest('script,style,noscript,template,code,pre,typelessity-widget')) continue;
      named++;
      if (parent.translate !== false) open.push(`<${parent.tagName.toLowerCase()} class="${parent.getAttribute('class') ?? ''}"> ${(node.textContent ?? '').trim().slice(0, 40)}`);
    }
    const isMark = new RegExp(markSource);
    const boxed: string[] = [];
    let marks = 0;
    for (const el of document.body.querySelectorAll(`span[translate="${off}"]`)) {
      if (!isMark.test(`<span ${[...el.attributes].map((a) => `${a.name}="${a.value}"`).join(' ')}></span>`)) continue;
      marks++;
      const parent = el.parentElement as HTMLElement;
      const own = getComputedStyle(el);
      const around = getComputedStyle(parent);
      const wrong: string[] = [];
      if (own.display !== 'inline') wrong.push(`display ${own.display}`);
      for (const p of ['margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width']) {
        if (own.getPropertyValue(p) !== '0px') wrong.push(`${p} ${own.getPropertyValue(p)}`);
      }
      for (const p of ['color', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'font-stretch', 'letter-spacing']) {
        if (own.getPropertyValue(p) !== around.getPropertyValue(p)) wrong.push(`${p} differs from the parent`);
      }
      if (/flex|grid/.test(around.display)) wrong.push(`parent is ${around.display}`);
      if (wrong.length) boxed.push(`<${parent.tagName.toLowerCase()} class="${parent.getAttribute('class') ?? ''}">: ${wrong.join(', ')}`);
    }
    return { named, open, marks, boxed };
  }, { markSource: MARK_RE.source, off: OFF });
}

async function sweep(page: Page, paths: readonly string[]): Promise<{ named: number; marks: number; failures: string[] }> {
  let named = 0;
  let marks = 0;
  const failures: string[] = [];
  for (const path of paths) {
    await open(page, path);
    const seen = await inspect(page);
    named += seen.named;
    marks += seen.marks;
    if (seen.open.length) failures.push(`${path}: name text nodes with translate===true: ${seen.open.length} > 0, e.g. ${seen.open[0]}`);
    if (seen.boxed.length) failures.push(`${path}: marks that change the look: ${seen.boxed.length}, e.g. ${seen.boxed[0]}`);
  }
  return { named, marks, failures };
}

test('NAME-NT P1 hydration keeps every mark and the text of main', async ({ page, browser, baseURL }) => {
  const still = await browser.newContext({ javaScriptEnabled: false, baseURL });
  await still.route((url) => !['localhost', '127.0.0.1'].includes(url.hostname), (route) => route.abort());
  const server = await still.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (/NG0?5\d\d/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  const read = (p: Page): Promise<{ marked: number; main: string }> =>
    p.evaluate((off) => ({
      marked: document.querySelectorAll(`[translate="${off}"]`).length,
      main: (document.querySelector('main')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    }), OFF);
  for (const path of HYDRATION_PAGES) {
    await server.goto(path);
    const before = await read(server);
    await open(page, path);
    const after = await read(page);
    expect(before.marked, `${path}: elements closed to translation in the server HTML`).toBeGreaterThan(0);
    expect(after.marked, `${path}: elements closed to translation after hydration`).toBe(before.marked);
    if (path !== '/') expect(after.main, `${path}: text of main after hydration`).toBe(before.main);
  }
  await still.close();
  expect(errors, 'hydration or page errors').toEqual([]);
});

test('NAME-NT P2 at 1280: on every page the name is closed to translation and the marks do not show', async ({ page }) => {
  test.setTimeout(300_000);
  expect(ALL_PAGES.length, 'built pages').toBeGreaterThanOrEqual(40);
  await page.setViewportSize({ width: 1280, height: 800 });
  const { named, marks, failures } = await sweep(page, ALL_PAGES);
  expect(failures).toEqual([]);
  expect(named, 'control: text nodes with the name').toBeGreaterThanOrEqual(1000);
  expect(marks, 'control: inserted marks').toBeGreaterThanOrEqual(1000);
});

test('NAME-NT P2 at 390: the same on nine pages of a phone', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const { named, marks, failures } = await sweep(page, [...HYDRATION_PAGES, ...DROP_CAP_PAGES]);
  expect(failures).toEqual([]);
  expect(named, 'control: text nodes with the name').toBeGreaterThanOrEqual(100);
  expect(marks, 'control: inserted marks').toBeGreaterThanOrEqual(100);
});

test('NAME-NT P3 the drop cap of an article does not move when the first word is marked', async ({ page }) => {
  for (const path of DROP_CAP_PAGES) {
    await open(page, path);
    await page.evaluate(() => document.fonts.ready);
    const measure = (): Promise<{ float: string; size: string; box: number[]; cap: number[]; first: string }> =>
      page.evaluate((off) => {
        const p = document.querySelector('.blog-post__body markdown > p:nth-of-type(2)') as HTMLElement;
        const cap = getComputedStyle(p, '::first-letter');
        const r = p.getBoundingClientRect();
        // The box of the letter itself: when Chrome drops the cap, the computed style of ::first-letter and the box of the paragraph stay as they were.
        const range = document.createRange();
        const text = document.createTreeWalker(p, NodeFilter.SHOW_TEXT).nextNode() as Text;
        range.setStart(text, 0);
        range.setEnd(text, 1);
        const l = range.getBoundingClientRect();
        return { float: cap.float, size: cap.fontSize, box: [r.x, r.y, r.width, r.height], cap: [l.x, l.y, l.width, l.height], first: p.firstElementChild?.getAttribute('translate') === off && p.firstChild === p.firstElementChild ? 'mark' : 'text' };
      }, OFF);
    const marked = await measure();
    expect(marked.float, `${path}: control, the paragraph has a drop cap`).toBe('left');
    expect(marked.first, `${path}: control, the paragraph starts with a mark`).toBe('mark');
    expect(marked.cap[3], `${path}: control, the first letter is drawn as a drop cap, taller than two lines`).toBeGreaterThan(60);
    await page.evaluate((off) => {
      for (const el of document.querySelectorAll(`.blog-post__body span[translate="${off}"]`)) el.replaceWith(el.textContent ?? '');
      document.querySelector('.blog-post__body')?.normalize();
    }, OFF);
    const plain = await measure();
    expect(plain.size, `${path}: font size of the drop cap`).toBe(marked.size);
    expect(plain.float, `${path}: float of the drop cap`).toBe(marked.float);
    marked.cap.forEach((v, i) => expect(Math.abs(v - plain.cap[i]), `${path}: box of the drop cap [${i}] ${v} → ${plain.cap[i]}`).toBeLessThanOrEqual(0.5));
    marked.box.forEach((v, i) => expect(Math.abs(v - plain.box[i]), `${path}: paragraph box [${i}] ${v} → ${plain.box[i]}`).toBeLessThanOrEqual(0.5));
  }
});
