import { test, expect, type Page } from './fixtures';

// TY-FSR-WEBDEV-PAGE, C1: what /for-web-developers and its two ways in look like on the screen. Every [after-webdev-…] test holds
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

test.describe('WEBDEV', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`${scheme} system theme`, () => {
      test.use({ colorScheme: scheme });

      for (const width of [390, 1440]) {
        test(`[after-webdev-en-${width}-${scheme}] the page at ${width}px: heading, tiers with «/ month» under the price, table, the letter wraps, the code scrolls, two actions`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.goto('/for-web-developers');
          await page.evaluate(() => document.fonts.ready);
          await expect(page.locator('main h1')).toHaveText(H1);
          await expect(page.locator('main .home-tiers')).toHaveCSS('display', 'grid');
          const prices = page.locator('main article.tier .tier__price');
          await expect(prices).toHaveCount(4);
          for (const i of [1, 2, 3]) {
            const price = prices.nth(i);
            await expect(price).toHaveCSS('font-size', width === 390 ? '36px' : '52px');
            await expect(price.locator('.tier__period')).toHaveCSS('font-size', '15px');
            const box = await price.evaluate((el) => {
              const textNode = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!;
              const range = document.createRange();
              range.selectNodeContents(textNode);
              const a = range.getBoundingClientRect();
              const p = el.querySelector('.tier__period')!.getBoundingClientRect();
              return { right: a.right, middle: a.top + a.height / 2, left: p.left, top: p.top };
            });
            expect(box.left, `tier ${i}: «/ month» starts under the price`).toBeLessThan(box.right);
            expect(box.top, `tier ${i}: «/ month» starts below the middle of the price`).toBeGreaterThanOrEqual(box.middle);
          }
          await expect(page.locator('main .gdpr-table tbody tr')).toHaveCount(4);
          const letter = page.locator(`main pre[aria-label="${EMAIL_NAME}"]`);
          await expect(letter).toHaveAttribute('role', 'region');
          expect(await letter.getAttribute('tabindex'), 'a block that does not scroll is not a Tab stop').toBeNull();
          await expect(letter).toHaveCSS('white-space', 'pre-wrap');
          const wrapped = await sideways(page, EMAIL_NAME);
          expect(wrapped.scroll, 'the letter wraps').toBeLessThanOrEqual(wrapped.client + 1);
          const code = page.locator('main pre[aria-label="Embed code, scrolls sideways"]');
          await expect(code).toHaveAttribute('tabindex', '0');
          await expect(code).toHaveCSS('white-space', 'pre');
          if (width === 390) {
            const scroller = await sideways(page, 'Embed code, scrolls sideways');
            expect(scroller.scroll, 'the embed code keeps its lines').toBeGreaterThan(scroller.client);
          }
          const actions = page.locator('main .how-cta__actions');
          await expect(actions).toHaveCSS('display', 'flex');
          await expect(actions.locator('.vc-btn-primary')).toHaveText('Get it free');
          await expect(actions.locator('.vc-btn-ghost')).toHaveText('Write to us');
          await expectSurface(page, scheme);
          await noSideScroll(page);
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

  test('at 320px the letter still wraps and the page does not scroll sideways', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/for-web-developers');
    await page.evaluate(() => document.fonts.ready);
    const wrapped = await sideways(page, EMAIL_NAME);
    expect(wrapped.scroll).toBeLessThanOrEqual(wrapped.client + 1);
    await noSideScroll(page);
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
