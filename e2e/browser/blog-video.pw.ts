import { test, expect, underPolicy, REDUCED_MOTION, type Page } from './fixtures';
import { CONTRAST_ENGINE } from './contrast-engine';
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
// ad-law P4 (founder 03.12): the press is the consent, and the line under the player says so before it
const CONSENT_LINE = "By pressing play you agree to load YouTube's player: Google then gets your IP address and may store data in your browser. See our privacy notice.";
const PLAYER_URL = `${HOME_VIDEO.embedUrl}?autoplay=1&rel=0`;
const WATCH = 'https://www.youtube.com/watch?v=p0EFSlF3iAc';
const FRAMES = process.env['TYL_VIDEO_FRAMES'];
const VIDEO_OBJECT = {
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  '@id': 'https://typelessity.com/blog/which-booking-widget-for-your-website-2026/#video',
  name: 'Which booking widget for your website in 2026? 4 kinds, 3 AI booking chats tested (one is ours)',
  description: `${LINE} Four kinds of booking tools, then three AI booking chats given the same kind of request.`,
  thumbnailUrl: ['https://typelessity.com/video/home-poster-booking-chats-1280.webp'],
  uploadDate: '2026-12-03T07:09:02+01:00',
  duration: 'PT6M26S',
  embedUrl: 'https://www.youtube-nocookie.com/embed/p0EFSlF3iAc',
};

// TYL-OVERVIEW-ARTICLE (K2): the overview video and its article. Every fact is written here as the upload has it, not read from videos.ts, so a field of the
// comparison video read into the overview (or the other way) is seen.
const OV_PATH = '/blog/what-does-an-ai-booking-widget-do-2026';
const OV_TITLE = 'What does an AI booking widget do?';
const OV_NOTE = 'Promotional video by Typelessity (made by Webappski).';
const OV_ID = 'lSZV6MR1mSM';
const OV_NAME = 'AI booking widget for a small business website: what Typelessity does, step by step (2026)';
const OV_WATCH = `https://www.youtube.com/watch?v=${OV_ID}`;
const OV_PLAYER_URL = `https://www.youtube-nocookie.com/embed/${OV_ID}?autoplay=1&rel=0`;
const OV_VIDEO_OBJECT = {
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  '@id': `https://typelessity.com${OV_PATH}/#video`,
  name: OV_NAME,
  description: `${OV_NOTE} A walkthrough of one booking with Typelessity, an AI booking chat for your website: voice, choices, review, delivery. The business is a made-up car workshop and the customer's voice is synthetic.`,
  thumbnailUrl: ['https://typelessity.com/video/overview-poster-1280.webp'],
  uploadDate: '2026-12-05T00:51:00+01:00',
  duration: 'PT7M57S',
  embedUrl: `https://www.youtube-nocookie.com/embed/${OV_ID}`,
};

const videoObjects = (page: Page) => page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
  .flatMap((s) => JSON.parse(s.textContent!) as { '@type'?: string }).filter((n) => n['@type'] === 'VideoObject'));

const settled = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
});

/** `top`: the distance in px from the top of the screen to the top of `of` (the menu is a sticky bar of about 76 px on top); without it `of` is only brought into view. */
async function frames(page: Page, name: string, of: string, top?: number): Promise<void> {
  if (!FRAMES) return;
  const width = page.viewportSize()!.width;
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.locator(of).first().scrollIntoViewIfNeeded();
    if (top !== undefined) await page.locator(of).first().evaluate((el, y) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - y), top);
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
    await expect(page.locator('#video-note p').last()).toHaveText(CONSENT_LINE);
    await expect(page.locator('#video-note').getByRole('link', { name: 'privacy notice' })).toHaveAttribute('href', '/privacy');
    await expect(page.locator('app-home-video').getByRole('link', { name: LINK })).toHaveCount(0);
    // CRO F1 (release round 03.12): the text of the article leads to the prices
    await expect(page.locator('.blog-post__body').getByRole('link', { name: 'the plans' })).toHaveAttribute('href', '/pricing');
    const facade = page.locator('app-home-video a.video-facade');
    // the still of the article is in the first screen, so it is not left for later (FINDINGS A2)
    await expect(facade.locator('img.video-facade-poster')).toHaveAttribute('loading', 'eager');
    await expect(facade.locator('img.video-facade-poster')).toHaveAttribute('fetchpriority', 'high');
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

// TYL release round (test-design A4, R68 п.3): the player of the article by the other ways in — keyboard, touch, a press before the page is
// hydrated, no JavaScript — and its look in the dark theme (A5). The same component as on the home page, asked on the article's own page.
const facadeOf = (page: Page) => page.locator('app-home-video a.video-facade');

/**
 * TYL-RED-FIX 2.9 (R59 / R67 p.3): the image of the still of a player that the browser made (a step from another article) has the `src`, `srcset` and `sizes` the server writes for that article, and is decoded.
 * What the server writes is read from the HTML it sends for the path, not typed here: a directive that writes nothing leaves an image with no source (no still at all).
 */
async function stillIsAsTheServerWritesIt(page: Page, path: string): Promise<void> {
  const served = await (await page.request.get(path)).text();
  const tag = /<img\b[^>]*\bvideo-facade-poster\b[^>]*>/.exec(served)?.[0];
  expect(tag, `${path}: the served page has the image of the still`).toBeTruthy();
  const attr = (name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag!)?.[1];
  const [src, srcset, sizes] = [attr('src'), attr('srcset'), attr('sizes')];
  expect(src && srcset && sizes, `${path}: the server writes the three attributes`).toBeTruthy();
  const img = facadeOf(page).locator('img.video-facade-poster');
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute('src', src!);
  await expect(img).toHaveAttribute('srcset', srcset!);
  await expect(img).toHaveAttribute('sizes', sizes!);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), `${path}: the still is loaded and decoded`).toBe(true);
}
const playerOf = (page: Page) => page.locator('app-home-video iframe');

/** The player is YouTube's page (an external service): answered here; counts how often it was asked for. */
async function stubPlayer(page: Page): Promise<{ hits: number }> {
  const log = { hits: 0 };
  await page.route(`${new URL(HOME_VIDEO.embedUrl).origin}/**`, async (route) => {
    log.hits++;
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub-player</title>' });
  });
  return log;
}

/** The page is Angular's: event replay takes its `jsaction` mark off the link when the page is hydrated (the «before hydration» test holds that the mark is there before). */
async function openArticle(page: Page): Promise<void> {
  await page.goto(PATH);
  await expect(facadeOf(page)).toHaveCount(1);
  await expect(facadeOf(page)).not.toHaveAttribute('jsaction', /.*/);
  await settled(page);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`article keyboard, ${scheme}`, () => {
    test.use({ colorScheme: scheme });
    test(`article video A3 (${scheme}): Tab goes from the header to the player, its ring is seen, Enter starts it and the focus goes into it`, async ({ page }) => {
      const player = await stubPlayer(page);
      await openArticle(page);
      const facade = facadeOf(page);
      await page.locator('header.blog-post__head a').last().focus();
      await page.keyboard.press('Tab');
      await expect(facade).toBeFocused();
      const ring = await facade.evaluate((el) => [getComputedStyle(el), getComputedStyle(el, '::after')].map((x) => ({ style: x.outlineStyle, width: parseFloat(x.outlineWidth) })));
      expect(ring.some((r) => r.style !== 'none' && r.width >= 2), JSON.stringify(ring)).toBe(true);
      await page.keyboard.press('Enter');
      await expect(playerOf(page)).toHaveAttribute('src', PLAYER_URL);
      await expect.poll(() => page.evaluate(() => document.activeElement === document.querySelector('app-home-video iframe')), 'the focus is in the player').toBe(true);
      await expect.poll(() => player.hits).toBe(1);
      expect(page.url()).toBe(BASE + PATH);
    });
  });
}

test.describe('article, phone', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test('article video A4 (390, touch): a tap makes the player in the place of the still, as wide as the screen', async ({ page }) => {
    const player = await stubPlayer(page);
    await openArticle(page);
    const before = (await facadeOf(page).boundingBox())!;
    expect(Math.abs(before.width - 390)).toBeLessThanOrEqual(0.5);
    expect(before.height).toBeGreaterThanOrEqual(200);
    await facadeOf(page).tap();
    await expect(playerOf(page)).toHaveAttribute('src', PLAYER_URL);
    await expect.poll(() => player.hits).toBe(1);
    const after = (await playerOf(page).boundingBox())!;
    for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(after[side] - before[side]), side).toBeLessThanOrEqual(1);
    expect(page.url()).toBe(BASE + PATH);
  });
});

test('article video A5: a press before the page is hydrated stays on the article and plays after it', async ({ page }) => {
  const player = await stubPlayer(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/main-*.js', async (route) => { await gate; await route.fallback(); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PATH, { waitUntil: 'commit' });
  const facade = facadeOf(page);
  // the held script is let go also when a statement before the release fails, so no route is left hanging
  try {
    await expect(facade).toHaveCount(1);
    await expect(facade, 'control: the page is not hydrated yet').toHaveAttribute('jsaction', /click/);
    await facade.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await facade.click();
    expect(page.url(), 'the early press did not leave the page').toBe(BASE + PATH);
    await expect(playerOf(page)).toHaveCount(0);
  } finally {
    release();
  }
  await expect(playerOf(page)).toHaveAttribute('src', PLAYER_URL);
  await expect.poll(() => player.hits).toBe(1);
});

test.describe('article without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('article video A6: the still is a link to the video on YouTube, there is no player, and nothing is asked of YouTube before the press', async ({ page, context }) => {
    const foreign: string[] = [];
    context.on('request', (r) => {
      if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== BASE) foreign.push(r.url());
    });
    await page.route('https://www.youtube.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub-watch</title>' }));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PATH);
    const facade = facadeOf(page);
    await expect(facade).toHaveAttribute('href', WATCH);
    await expect(page.locator('app-home-video').getByRole('link', { name: 'Watch on YouTube' })).toHaveAttribute('href', WATCH);
    await expect(page.locator('iframe')).toHaveCount(0);
    await facade.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    expect(foreign).toEqual([]);
    await facade.click();
    await expect(page).toHaveURL(WATCH);
  });
});

for (const width of [390, 1440]) {
  test.describe(`article, dark theme ${width}`, () => {
    test.use({ colorScheme: 'dark' });
    test(`article video A7 (${width}, dark): the page is dark, the Play mark keeps its colours, the words around the player are readable`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openArticle(page);
      const style = (selector: string, prop: 'fill' | 'stroke' | 'backgroundColor') => page.locator(selector).evaluate((el, p) => getComputedStyle(el)[p], prop);
      const paper = await style('body', 'backgroundColor');
      const channels = paper.match(/\d+/g)!.slice(0, 3).map(Number);
      expect(Math.max(...channels), `the page is not dark: ${paper}`).toBeLessThan(64);
      const accent = await page.evaluate(() => {
        const probe = document.createElement('span');
        probe.style.backgroundColor = 'var(--accent)';
        document.body.appendChild(probe);
        const value = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return value;
      });
      expect(await style('app-home-video .video-facade-icon rect', 'stroke'), 'the ring is the colour of the page').toBe(paper);
      expect(await style('app-home-video .video-facade-icon rect', 'fill')).toBe(accent);
      expect(await style('app-home-video .video-facade-icon path', 'fill')).toBe('rgb(255, 255, 255)');
      for (const [scope, atLeast] of [['app-home-video', 4], ['header.blog-post__head', 4]] as const) {
        const { seen, bad } = (await page.evaluate(`(${CONTRAST_ENGINE})(${JSON.stringify({ scope })})`)) as { seen: number; bad: string[] };
        expect(seen, `texts measured in ${scope}`).toBeGreaterThanOrEqual(atLeast);
        expect(bad, scope).toEqual([]);
      }
    });
  });
}

/** The router listens to popstate: the same document goes on to another article. */
const stepTo = (page: Page, path: string) => page.evaluate((p) => {
  history.pushState(null, '', p);
  dispatchEvent(new PopStateEvent('popstate', { state: null }));
}, path);

// TYL-OVERVIEW-ARTICLE: a step from article to article inside the app reuses the component, so the head and the player have to follow the post.
test('article video A8: a step from article to article inside the app takes the player and the VideoObject along, or away', async ({ page, context }) => {
  const youtube: string[] = [];
  const stills: string[] = [];
  context.on('request', (r) => {
    if (/(^|\.)(youtube-nocookie|youtube|ytimg)\.com$/.test(new URL(r.url()).hostname)) youtube.push(r.url());
    if (new URL(r.url()).pathname.startsWith('/video/')) stills.push(new URL(r.url()).pathname);
  });
  const step = (path: string) => stepTo(page, path);
  const videos = async () => (await videoObjects(page)).length;
  await openArticle(page);
  await expect.poll(videos).toBe(1);
  await page.evaluate(() => { document.documentElement.dataset['sameDocument'] = 'yes'; });

  await step('/blog/latency-budgets');
  await expect(page.locator('h1')).toHaveText('A one-second latency target for AI booking');
  await expect.poll(videos).toBe(0);
  await expect(facadeOf(page)).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('h1')).toHaveText(TITLE);
  await expect.poll(videos).toBe(1);
  await expect(facadeOf(page)).toHaveCount(1);
  await stillIsAsTheServerWritesIt(page, PATH);

  // the overview has the facts of its upload (K2): its own player and its own VideoObject, the one of the comparison gone with the page
  const askedBeforeTheStep = stills.length;
  await step(OV_PATH);
  await expect(page.locator('h1')).toHaveText(OV_TITLE);
  await expect.poll(videos).toBe(1);
  expect(await videoObjects(page)).toEqual([OV_VIDEO_OBJECT]);
  await expect(facadeOf(page)).toHaveCount(1);
  await expect(facadeOf(page)).toHaveAttribute('href', OV_WATCH);
  await expect(page.locator('#video-lead')).toHaveCount(1);
  await expect(page.locator('#video-note')).toContainText(OV_NOTE);
  // TYL-RED-FIX 2.9: the still of the overview, made by the browser after the step, is complete and asked for once (the first still of this article: no other file of /video/ with it)
  await stillIsAsTheServerWritesIt(page, OV_PATH);
  expect(stills.slice(askedBeforeTheStep).filter((p) => p.startsWith('/video/overview-poster-')), 'the still of the overview is asked for once after the step').toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.dataset['sameDocument']), 'control: the page was never loaded anew').toBe('yes');
  expect(youtube, 'nothing is asked of YouTube without a press').toEqual([]);
});

// TYL-OVERVIEW-ARTICLE (K2): the overview article, in its own words. A9 holds what A1 holds for the comparison article, with the overview's own facts; A10 holds that
// a player pressed on one article is not carried over to the next one.
for (const [width, height] of [[390, 844], [1440, 900]] as const) {
  test(`article video A9 (${width}): the overview article has the player of the overview under its header, silent until the press, with its own still and its own VideoObject`, async ({ page, context }) => {
    const foreign: string[] = [];
    context.on('request', (r) => {
      if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== BASE) foreign.push(r.url());
    });
    const log = await stubPlayer(page);
    const served = await (await page.request.get(OV_PATH)).text();
    expect(served).toContain('"VideoObject"');
    expect(served).toContain('video-facade');

    await page.setViewportSize({ width, height });
    await underPolicy(page);
    await page.goto(OV_PATH, { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveText(OV_TITLE);
    await expect(page.locator('article.blog-post > header.blog-post__head + app-home-video + .blog-post__body')).toHaveCount(1);
    await expect(page.locator('#video-note')).toContainText(OV_NOTE);
    await expect(page.locator('#video-note p').last()).toHaveText(CONSENT_LINE);
    await expect(page.locator('#video-note').getByRole('link', { name: 'privacy notice' })).toHaveAttribute('href', '/privacy');
    const facade = facadeOf(page);
    await expect(facade).toHaveAttribute('href', OV_WATCH);
    await expect(facade).toHaveAttribute('aria-label', 'Play the video (7:57)');
    const poster = facade.locator('img.video-facade-poster');
    await expect(poster).toHaveAttribute('src', '/video/overview-poster-720.webp');
    await expect(poster).toHaveAttribute('srcset', '/video/overview-poster-720.webp 720w, /video/overview-poster-1280.webp 1280w');
    await expect(poster).toHaveAttribute('loading', 'eager');
    await expect(poster).toHaveAttribute('fetchpriority', 'high');
    for (const id of (await facade.getAttribute('aria-describedby'))!.split(' ')) await expect(page.locator(`#${id}`), id).toHaveCount(1);
    expect(await videoObjects(page)).toEqual([OV_VIDEO_OBJECT]);
    await settled(page);

    // what each frame of the decided look shows, in both themes: the still is seen, the line is under the player, the player is above the text
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await poster.evaluate((i: HTMLImageElement) => i.decode());
      await settled(page);
      await expect(poster, `${colorScheme}: the still is seen`).toBeVisible();
      expect(await poster.evaluate((i: HTMLImageElement) => i.naturalWidth), `${colorScheme}: the still has loaded`).toBeGreaterThan(0);
      const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
      const [frame, note, body] = [await box('app-home-video .video-frame'), await box('#video-note'), await box('.blog-post__body')];
      expect(frame.height, `${colorScheme}: the player has its height`).toBeGreaterThan(100);
      expect(note.y, `${colorScheme}: the line stands under the player`).toBeGreaterThanOrEqual(frame.y + frame.height - 1);
      expect(body.y, `${colorScheme}: the player stands above the text`).toBeGreaterThanOrEqual(frame.y + frame.height - 1);
      if (colorScheme === 'dark') {
        const paper = await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(Math.max(...paper.match(/\d+/g)!.slice(0, 3).map(Number)), `the page is dark: ${paper}`).toBeLessThan(64);
      }
    }
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await frames(page, 'overview', 'article.blog-post > header');
    // the second kind of frame: the whole player with its lines under it, just below the menu (on a computer the first screen ends in the middle of the player)
    await frames(page, 'overview-player', 'app-home-video', 96);

    expect(foreign, 'requests before any press').toEqual([]);
    expect(log.hits, 'the player was not asked for before the press').toBe(0);
    await expect(page.locator('iframe')).toHaveCount(0);
    await facade.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await facade.click();
    await expect(page.locator('app-home-video iframe')).toHaveAttribute('src', OV_PLAYER_URL);
    await expect(page.locator('app-home-video iframe')).toHaveAttribute('title', OV_NAME);
    await expect.poll(() => log.hits, 'the player was asked for, so the policy let the frame through').toBe(1);
    expect(await page.evaluate(() => window.__csp)).toEqual([]);
    expect(page.url()).toBe(BASE + OV_PATH);
  });
}

test('article video A10: a player pressed on one article is not carried over to the next one, there or back', async ({ page, context }) => {
  const asked: string[] = [];
  context.on('request', (r) => asked.push(r.url()));
  const log = await stubPlayer(page);
  await openArticle(page);
  await facadeOf(page).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await facadeOf(page).click();
  await expect(playerOf(page)).toHaveAttribute('src', PLAYER_URL);
  await expect.poll(() => log.hits).toBe(1);
  await page.evaluate(() => { document.documentElement.dataset['sameDocument'] = 'yes'; });

  // straight from a playing article to the other one with a video: the component stays, its input changes
  await stepTo(page, OV_PATH);
  await expect(page.locator('h1')).toHaveText(OV_TITLE);
  await expect(facadeOf(page), 'the overview shows its still, not the player of the comparison').toHaveCount(1);
  await expect(playerOf(page)).toHaveCount(0);
  await expect(facadeOf(page)).toHaveAttribute('href', OV_WATCH);
  await expect.poll(async () => (await videoObjects(page)).length).toBe(1);
  expect(await page.evaluate(() => document.documentElement.dataset['sameDocument']), 'control: the page was never loaded anew').toBe('yes');
  expect(asked.filter((u) => u.includes(OV_ID)), 'nothing of the overview was asked for without a press').toEqual([]);
  expect(log.hits, 'and the player was asked for once, by the press on the comparison').toBe(1);

  // and a press on the overview, then back to the comparison: the same
  await facadeOf(page).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await facadeOf(page).click();
  await expect(playerOf(page)).toHaveAttribute('src', OV_PLAYER_URL);
  await page.goBack();
  await expect(page.locator('h1')).toHaveText(TITLE);
  await expect(facadeOf(page)).toHaveCount(1);
  await expect(playerOf(page)).toHaveCount(0);
  await expect(facadeOf(page)).toHaveAttribute('href', WATCH);
  expect(await page.evaluate(() => document.documentElement.dataset['sameDocument']), 'control: the page was never loaded anew').toBe('yes');
});

// TYL-RED-FIX 2.5 (founder 26.10 «Ни в коем случае мы не должны показывать, что эти только две строчки», and 27.10): the still of the overview article is the cover without the
// yellow pill «2 lines of code». The pill stood at x 56 px, y 470 px of the 1280 x 720 picture, on the purple-pink gradient left of the phone; the headline «widget?» is the same yellow.
// The two files are decoded by the browser into a canvas (the pictures are of this site, so the canvas is not tainted), the region of the pill is scaled to the size of the file, and the yellow
// pixels of the pill's colour (#ffd83d, within the loss of the webp) are counted there and, as a control that the count sees yellow at all, under the headline.
for (const w of [720, 1280] as const) {
  test(`article video A11 (${w}): the still of the overview has no yellow pill «2 lines of code» (the region of the pill is without its colour, the headline is yellow)`, async ({ page }) => {
    await page.goto(OV_PATH, { waitUntil: 'domcontentloaded' });
    const count = await page.evaluate(async (file) => {
      const img = new Image();
      img.src = file;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const k = img.naturalWidth / 1280;
      const yellow = (x0: number, y0: number, x1: number, y1: number): number => {
        const d = ctx.getImageData(Math.round(x0 * k), Math.round(y0 * k), Math.round((x1 - x0) * k), Math.round((y1 - y0) * k)).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i]! > 225 && d[i + 1]! > 190 && d[i + 1]! < 236 && d[i + 2]! < 120) n++;
        return n;
      };
      return { pill: yellow(40, 460, 480, 600), headline: yellow(40, 290, 560, 420), size: [img.naturalWidth, img.naturalHeight] };
    }, `/video/overview-poster-${w}.webp`);
    expect(count.size, 'the file has the size of the markup').toEqual(w === 720 ? [720, 405] : [1280, 720]);
    expect(count.headline, 'control: the yellow headline «widget?» is counted').toBeGreaterThan(1000);
    expect(count.pill, 'no yellow of the pill «2 lines of code» in its region').toBeLessThan(30);
  });
}
