import { test, expect } from './fixtures';

// TYL-INSTALL-EMBED-SECTION, CRO F3 (round 2026-12-16): two articles send the reader to /install#embed, under a sticky header
// (76 px, 72 px on a phone). The link is followed as a reader follows it (a full page load from the article); after the page
// has settled the heading of the section stands whole below the lower edge of the header.

for (const width of [390, 1280]) {
  test(`/install#embed from the free-widget article at ${width}px: the heading of the section is below the header`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/blog/free-booking-widget-for-your-website', { waitUntil: 'networkidle' });
    await page.locator('.blog-post__body a[href="/install#embed"]').click();
    await expect(page).toHaveURL(/\/install#embed$/);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000); // the router scrolls to the anchor itself, after the browser did
    const g = await page.evaluate(() => {
      const h2 = document.querySelector('#embed h2')!.getBoundingClientRect();
      return { top: h2.top, bottom: h2.bottom, header: document.querySelector('app-header')!.getBoundingClientRect().bottom, height: window.innerHeight };
    });
    expect(g.top, `heading top ${g.top}, header bottom ${g.header}`).toBeGreaterThanOrEqual(g.header);
    expect(g.bottom, 'the heading is on the screen').toBeLessThanOrEqual(g.height);
  });
}
