import { test, expect, type Page } from './fixtures';

// TYL-INSTALL-EMBED-SECTION, CRO F3 (round 2026-12-16) and code review CR-2, CR-3: a link with a fragment puts the heading it names
// whole below the lower edge of the sticky header (76 px, 72 px on a phone). Three ways a reader takes it: a full page load from an
// article (/install#embed), and two links of the site itself (/install → #setup-with-us, /gdpr → /faq#privacy).

/**
 * The scroll to an anchor is the router's own: it calls window.scrollTo after the page is rendered. On a full load the browser has
 * already jumped by then, so a measurement made at that moment passes whatever the router does next. Wait for that call, then for
 * the page to stand still for 20 frames, then measure.
 */
async function countScrolls(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __scrolls: number };
    w.__scrolls = 0;
    const scrollTo = window.scrollTo.bind(window) as (...a: unknown[]) => void;
    window.scrollTo = ((...a: unknown[]) => { w.__scrolls++; scrollTo(...a); }) as typeof window.scrollTo;
  });
}

async function headingBelowHeader(page: Page, heading: string): Promise<void> {
  const stands = () => new Promise<boolean>((done) => {
    const y = window.scrollY;
    let frames = 0;
    const tick = () => {
      if (window.scrollY !== y) done(false);
      else if (++frames === 20) done((window as unknown as { __scrolls: number }).__scrolls > 0);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await expect.poll(() => page.evaluate(stands), { message: 'the router scrolled and the page stands still' }).toBe(true);
  const g = await page.evaluate((selector) => {
    const h = document.querySelector(selector)!.getBoundingClientRect();
    return { top: h.top, bottom: h.bottom, header: document.querySelector('app-header')!.getBoundingClientRect().bottom, height: window.innerHeight };
  }, heading);
  expect(g.top, `heading top ${g.top}, header bottom ${g.header}`).toBeGreaterThanOrEqual(g.header);
  expect(g.bottom, 'the heading is on the screen').toBeLessThanOrEqual(g.height);
}

// What is measured is the first line of the section the reader sees. In #setup-with-us a kicker stands above the h2: with no offset the
// section top goes under the header while the h2 still stands 85 px below it, clear of the header (probe of 2026-12-16; header 72/76).
// With no setOffset the full load of /install#embed at 390 px still passes: the browser's own jump honours the CSS scroll-margin-top of
// .install-block; the router's scroll (every other case here) ignores it.
const SPA = [
  { from: '/install', href: '/install#setup-with-us', heading: '#setup-with-us .vc-kicker' },
  { from: '/gdpr', href: '/faq#privacy', heading: '#privacy h2' },
];

for (const width of [390, 1280]) {
  test(`/install#embed from the free-widget article at ${width}px: the heading of the section is below the header`, async ({ page }) => {
    await countScrolls(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/blog/free-booking-widget-for-your-website', { waitUntil: 'networkidle' });
    await page.locator('.blog-post__body a[href="/install#embed"]').click();
    await expect(page).toHaveURL(/\/install#embed$/);
    await headingBelowHeader(page, '#embed h2');
  });

  for (const { from, href, heading } of SPA) {
    test(`${from} → ${href} by the link of the site at ${width}px: the heading is below the header`, async ({ page }) => {
      await countScrolls(page);
      await page.setViewportSize({ width, height: 844 });
      await page.goto(from, { waitUntil: 'networkidle' });
      await page.evaluate(() => Object.assign(window, { __sameDocument: true, __scrolls: 0 }));
      await page.locator(`a[href="${href}"]`).click();
      await expect(page).toHaveURL((u) => u.pathname + u.hash === href);
      await headingBelowHeader(page, heading);
      expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument), 'the link reloaded the page').toBe(true);
    });
  }
}
