import { test, expect, type Page } from './fixtures';

// TY-FSR-WEBDEV-PAGE: what /for-web-developers, its Polish page /pl/dla-tworcow-stron and the ways in look like on the screen. Every [after-webdev-…] test holds
// the statement of one frame (R64). The words are held by e2e/webdev-page.spec.ts over the built HTML. Chromium only.

const H1 = 'Typelessity on the websites you build for clients';
const EMAIL_NAME = 'Example booking request email';

async function expectSurface(page: Page, scheme: 'light' | 'dark'): Promise<void> {
  const value = await page.evaluate(() => {
    const m = getComputedStyle(document.body).backgroundColor.match(/rgba?\(([^)]+)\)/)!;
    const [r, g, b] = m[1]!.split(/[\s,/]+/).filter(Boolean).map(parseFloat) as [number, number, number];
    const lin = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  });
  if (scheme === 'light') expect(value, 'the page background is light').toBeGreaterThan(0.8);
  else expect(value, 'the page background is dark').toBeLessThan(0.1);
}

const noSideScroll = async (page: Page) => {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(scroll, 'no horizontal scroll').toBeLessThanOrEqual(client);
};

const sideways = (page: Page, name: string) =>
  page.locator(`main pre[aria-label="${name}"]`).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));

interface PageWords { path: string; h1: string; emailName: string; codeName: string; primary: string; ghost: string; period: string }

const EN_PAGE: PageWords = { path: '/for-web-developers', h1: H1, emailName: EMAIL_NAME, codeName: 'Embed code, scrolls sideways', primary: 'Get it free', ghost: 'Write to us', period: '/ month' };
const PL_PAGE: PageWords = {
  path: '/pl/dla-tworcow-stron', h1: 'Typelessity na stronach, które tworzysz dla klientów', emailName: 'Przykładowy e-mail ze zgłoszeniem',
  codeName: 'Kod osadzenia, przewija się w\u00a0bok', primary: 'Wypróbuj Free Pilot', ghost: 'Napisz do nas', period: '/ mies. netto',
};

/** The three paid tiers print the period under the price, never beside it. */
async function expectPeriodUnderPrice(page: Page, period: string): Promise<void> {
  const prices = page.locator('main article.tier .tier__price');
  await expect(prices).toHaveCount(4);
  for (const i of [1, 2, 3]) {
    const price = prices.nth(i);
    await expect(price.locator('.tier__period')).toHaveText(period);
    const box = await price.evaluate((el) => {
      const textNode = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!;
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const a = range.getBoundingClientRect();
      const p = el.querySelector('.tier__period')!.getBoundingClientRect();
      return { right: a.right, middle: a.top + a.height / 2, left: p.left, top: p.top };
    });
    expect(box.left, `tier ${i}: «${period}» starts under the price`).toBeLessThan(box.right);
    expect(box.top, `tier ${i}: «${period}» starts below the middle of the price`).toBeGreaterThanOrEqual(box.middle);
  }
}

/** The statements of one frame (R64), the same for both languages. */
async function expectPage(page: Page, words: PageWords, width: number, scheme: 'light' | 'dark'): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(words.path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('main h1')).toHaveText(words.h1);
  await expect(page.locator('main .home-tiers')).toHaveCSS('display', 'grid');
  for (const i of [1, 2, 3]) {
    const price = page.locator('main article.tier .tier__price').nth(i);
    await expect(price).toHaveCSS('font-size', width === 390 ? '36px' : '52px');
    await expect(price.locator('.tier__period')).toHaveCSS('font-size', '15px');
  }
  await expectPeriodUnderPrice(page, words.period);
  await expect(page.locator('main .gdpr-table tbody tr')).toHaveCount(4);
  const letter = page.locator(`main pre[aria-label="${words.emailName}"]`);
  await expect(letter).toHaveAttribute('role', 'region');
  expect(await letter.getAttribute('tabindex'), 'a block that does not scroll is not a Tab stop').toBeNull();
  await expect(letter).toHaveCSS('white-space', 'pre-wrap');
  const wrapped = await sideways(page, words.emailName);
  expect(wrapped.scroll, 'the letter wraps').toBeLessThanOrEqual(wrapped.client + 1);
  const code = page.locator(`main pre[aria-label="${words.codeName}"]`);
  await expect(code).toHaveAttribute('tabindex', '0');
  await expect(code).toHaveCSS('white-space', 'pre');
  if (width === 390) {
    const scroller = await sideways(page, words.codeName);
    expect(scroller.scroll, 'the embed code keeps its lines').toBeGreaterThan(scroller.client);
  }
  const actions = page.locator('main .how-cta__actions');
  await expect(actions).toHaveCSS('display', 'flex');
  await expect(actions.locator('.vc-btn-primary')).toHaveText(words.primary);
  await expect(actions.locator('.vc-btn-ghost')).toHaveText(words.ghost);
  await expectSurface(page, scheme);
  await noSideScroll(page);
}

test.describe('WEBDEV', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`${scheme} system theme`, () => {
      test.use({ colorScheme: scheme });

      for (const width of [390, 1440]) {
        test(`[after-webdev-en-${width}-${scheme}] the page at ${width}px: heading, tiers with «/ month» under the price, table, the letter wraps, the code scrolls, two actions`, async ({ page }) => {
          await expectPage(page, EN_PAGE, width, scheme);
        });

        test(`[after-webdev-pl-${width}-${scheme}] the Polish page at ${width}px: the same statements, Polish words, the shell stays English`, async ({ page }) => {
          await expectPage(page, PL_PAGE, width, scheme);
          await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
          for (const shell of ['header.vc-nav', 'footer.vc-footer']) await expect(page.locator(shell)).toHaveAttribute('lang', 'en');
          if (width === 1440) {
            // the narrowest width at which the four tiers stand in one row
            await page.setViewportSize({ width: 1121, height: 900 });
            await expectPeriodUnderPrice(page, '/ mies. netto');
            await noSideScroll(page);
          }
        });

        test(`[after-webdev-footer-${width}-${scheme}] the footer of / leads to the page without a reload, at ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.goto('/');
          await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
          const link = page.locator('footer a[href="/for-web-developers"]');
          await expect(link).toHaveText('For web developers');
          await link.scrollIntoViewIfNeeded();
          await expect(link).toBeVisible();
          await link.click();
          await expect(page).toHaveURL(/\/for-web-developers$/);
          await expect(page.locator('main h1')).toHaveText(H1);
          expect(await page.evaluate(() => (window as unknown as { marker: number }).marker), 'no full reload').toBe(1);
        });
      }

      test(`[after-webdev-pricing-link-${scheme}] the line under «How to install it» on /pricing leads to the page`, async ({ page }) => {
        await page.goto('/pricing');
        const link = page.locator('main .pricing-install a[href="/for-web-developers"]');
        await expect(link).toHaveText('Building websites for clients? One account per client site →');
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeVisible();
        const install = await page.locator('main .pricing-install a[href="/install"]').boundingBox();
        const box = await link.boundingBox();
        expect(box!.y, 'on its own line, under the install link').toBeGreaterThan(install!.y);
        await link.click();
        await expect(page).toHaveURL(/\/for-web-developers$/);
        await expect(page.locator('main h1')).toHaveText(H1);
      });
    });
  }

  for (const words of [EN_PAGE, PL_PAGE]) {
    test(`at 320px the letter still wraps and ${words.path} does not scroll sideways`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(words.path);
      await page.evaluate(() => document.fonts.ready);
      const wrapped = await sideways(page, words.emailName);
      expect(wrapped.scroll).toBeLessThanOrEqual(wrapped.client + 1);
      await noSideScroll(page);
    });
  }

  test('client-side chain: /for-web-developers → «Polski» → the Polish page → «English» → back, the head follows every step, no reload', async ({ page }) => {
    await page.goto('/for-web-developers');
    await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
    const head = () =>
      page.evaluate(() => ({
        lang: document.documentElement.lang,
        alternates: document.querySelectorAll('link[rel="alternate"][hreflang]').length,
        ogLocale: document.querySelector('meta[property="og:locale"]')?.getAttribute('content') ?? null,
        spa: (window as unknown as { marker?: number }).marker === 1,
      }));
    await expect.poll(head).toEqual({ lang: 'en', alternates: 3, ogLocale: 'en_US', spa: true });
    await page.locator('footer.vc-footer a[hreflang="pl"]').click();
    await expect(page).toHaveURL(/\/pl\/dla-tworcow-stron$/);
    await expect(page.locator('main h1')).toHaveText(PL_PAGE.h1);
    await expect.poll(head).toEqual({ lang: 'pl', alternates: 3, ogLocale: 'pl_PL', spa: true });
    await page.locator('footer.vc-footer a[hreflang="en"]').click();
    await expect(page).toHaveURL(/\/for-web-developers$/);
    await expect(page.locator('main h1')).toHaveText(H1);
    await expect.poll(head).toEqual({ lang: 'en', alternates: 3, ogLocale: 'en_US', spa: true });
  });

  test('a direct visit hydrates without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (/NG0\d+/.test(m.text())) errors.push(m.text()); });
    const response = await page.goto('/for-web-developers');
    expect(response!.status()).toBe(200);
    await expect(page.locator('main h1')).toHaveText(H1);
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
  });
});
