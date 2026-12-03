import { test, expect, underPolicy, REDUCED_MOTION, type Page } from './fixtures';
import { join } from 'node:path';
import { HOME_VIDEO } from '../../src/app/pages/home/home-video';

// TYL-VIDEO-ARTICLE (founder 03.12): the article about the comparison video. The player stands between the header and the text of the
// article (frames «variant A»), nothing is asked of YouTube before a press, the one VideoObject of the site is on this page, and the video
// block of the home page links here. Frames of the decided look are written when TYL_VIDEO_FRAMES names a folder.

test.use(REDUCED_MOTION);

const BASE = 'http://localhost:4000';
const PATH = '/blog/which-booking-widget-for-your-website-2026';
const TITLE = 'Which booking widget for your website in 2026?';
const LINE = 'Promotional video by Typelessity (made by Webappski), one of the three chats compared.';
const LINK = 'Read the article about this test →';
const PLAYER_URL = `${HOME_VIDEO.embedUrl}?autoplay=1&rel=0`;
const FRAMES = process.env['TYL_VIDEO_FRAMES'];
const VIDEO_OBJECT = {
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: 'Which booking widget for your website in 2026? 4 kinds, 3 AI booking chats tested (one is ours)',
  description: `${LINE} Four kinds of booking tools, then three AI booking chats given the same kind of request.`,
  thumbnailUrl: ['https://typelessity.com/video/home-poster-booking-chats-1280.webp'],
  uploadDate: '2026-12-03T07:09:02+01:00',
  duration: 'PT6M26S',
  contentUrl: 'https://www.youtube.com/watch?v=p0EFSlF3iAc',
  embedUrl: 'https://www.youtube-nocookie.com/embed/p0EFSlF3iAc',
};

const videoObjects = (page: Page) => page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
  .flatMap((s) => JSON.parse(s.textContent!) as { '@type'?: string }).filter((n) => n['@type'] === 'VideoObject'));

const settled = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
});

async function frames(page: Page, name: string, of: string): Promise<void> {
  if (!FRAMES) return;
  const width = page.viewportSize()!.width;
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.locator(of).first().scrollIntoViewIfNeeded();
    await page.locator('img.video-facade-poster').evaluate((i: HTMLImageElement) => i.decode());
    await settled(page);
    await page.screenshot({ path: join(FRAMES, `${name}-${width}-${colorScheme}.png`), animations: 'disabled' });
  }
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
}

for (const [width, height] of [[390, 844], [1440, 900]] as const) {
  test(`article video A1 (${width}): the player under the header, silent until the press, one VideoObject in the server's HTML`, async ({ page, context }) => {
    const foreign: string[] = [];
    context.on('request', (r) => {
      if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== BASE) foreign.push(r.url());
    });
    let played = 0;
    await page.route(`${new URL(HOME_VIDEO.embedUrl).origin}/**`, async (route) => {
      played++;
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub-player</title>' });
    });
    const served = await (await page.request.get(PATH)).text();
    expect(served).toContain('"VideoObject"');
    expect(served).toContain('video-facade');

    await page.setViewportSize({ width, height });
    await underPolicy(page);
    await page.goto(PATH, { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveText(TITLE);
    await expect(page.locator('article.blog-post > header.blog-post__head + app-home-video + .blog-post__body')).toHaveCount(1);
    await expect(page.locator('#video-note')).toContainText(LINE);
    await expect(page.locator('app-home-video').getByRole('link', { name: LINK })).toHaveCount(0);
    const facade = page.locator('app-home-video a.video-facade');
    for (const id of (await facade.getAttribute('aria-describedby'))!.split(' ')) await expect(page.locator(`#${id}`), id).toHaveCount(1);
    expect(await videoObjects(page)).toEqual([VIDEO_OBJECT]);
    await settled(page);

    const g = await page.evaluate(() => {
      const article = document.querySelector('article.blog-post')!;
      const style = getComputedStyle(article);
      const f = document.querySelector('.video-frame')!.getBoundingClientRect();
      return {
        left: f.left, width: f.width, bottom: f.bottom + scrollY,
        columnLeft: article.getBoundingClientRect().left + parseFloat(style.paddingLeft),
        columnWidth: article.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(g.overflow).toBe(0);
    if (width === 390) {
      expect(Math.abs(g.left)).toBeLessThanOrEqual(1);
      expect(Math.abs(g.width - width)).toBeLessThanOrEqual(1);
      expect(g.bottom, 'the whole player is on the first screen of the phone').toBeLessThanOrEqual(height);
    } else {
      expect(Math.abs(g.left - g.columnLeft)).toBeLessThanOrEqual(1);
      expect(Math.abs(g.width - g.columnWidth)).toBeLessThanOrEqual(1);
    }
    await frames(page, 'article', 'article.blog-post > header');

    expect(foreign, 'requests before any press').toEqual([]);
    await expect(page.locator('iframe')).toHaveCount(0);
    await facade.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await facade.click();
    await expect(page.locator('app-home-video iframe')).toHaveAttribute('src', PLAYER_URL);
    await expect.poll(() => played, 'the player was asked for, so the policy let the frame through').toBe(1);
    expect(await page.evaluate(() => window.__csp)).toEqual([]);
    expect(page.url()).toBe(BASE + PATH);
  });

  test(`article video A2 (${width}): the home block links to the article, and the VideoObject leaves the head with the page`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/', { waitUntil: 'networkidle' });
    expect(await videoObjects(page)).toEqual([]);
    const row = page.locator('#video .video-watch');
    const watch = row.getByRole('link', { name: 'Watch on YouTube →' });
    const read = row.getByRole('link', { name: LINK });
    await expect(read).toHaveAttribute('href', PATH);
    await read.scrollIntoViewIfNeeded();
    await settled(page);
    const [a, b] = [(await watch.boundingBox())!, (await read.boundingBox())!];
    expect(b.height).toBeGreaterThanOrEqual(44);
    if (width === 390) {
      expect(b.y, 'on the phone the second link is a line of its own').toBeGreaterThanOrEqual(a.y + a.height - 1);
      expect(Math.abs(b.x - a.x), 'and starts where the first one starts').toBeLessThanOrEqual(1);
    } else {
      expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(b.x - (a.x + a.width) - 24)).toBeLessThanOrEqual(1);
    }
    await frames(page, 'home', '#video .video-watch');

    await read.click();
    await expect(page).toHaveURL(BASE + PATH);
    await expect(page.locator('article.blog-post app-home-video a.video-facade')).toHaveCount(1);
    await expect.poll(async () => (await videoObjects(page)).length).toBe(1);
    await page.locator('a.blog-post__back').click();
    await expect(page).toHaveURL(`${BASE}/blog`);
    await expect.poll(async () => (await videoObjects(page)).length).toBe(0);
  });
}
