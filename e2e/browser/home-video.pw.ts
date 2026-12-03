import { test, expect, underPolicy, REDUCED_MOTION, SITE_HEADERS, WIDGET_ORIGIN, API_ORIGIN, type BrowserContext, type Page } from './fixtures';
import { join } from 'node:path';
import { HOME_VIDEO } from '../../src/app/pages/home/home-video';

// TYL-VIDEO-COMPARE (founder 03.12): the comparison video on the home page. Until the visitor presses play, the page sends nothing to
// YouTube or Google — the sentence on /privacy stands on that; after the press the player of youtube-nocookie.com takes the place of the
// still. The player itself is YouTube's, so it is stubbed here (an external service); CSP is proven under the headers of vercel.json.
// Frames of the decided look are written when TYL_VIDEO_FRAMES names a folder.

test.use(REDUCED_MOTION);

const BASE = 'http://localhost:4000';
const WATCH = 'https://www.youtube.com/watch?v=p0EFSlF3iAc';
const NAME = 'Which booking widget for your website in 2026? 4 kinds, 3 AI booking chats tested (one is ours)';
const EMBED_ORIGIN = new URL(HOME_VIDEO.embedUrl).origin;
const PLAYER_URL = `${HOME_VIDEO.embedUrl}?autoplay=1&rel=0`;
/** Stricter than «the hosts of the policy»: the home page of today asks nobody else, so a new host here is a reason to re-read /privacy. */
const ALLOWED = new Set([BASE, WIDGET_ORIGIN, API_ORIGIN]);
const GOOGLE_FAMILY = /(youtube|ytimg|googlevideo|google|doubleclick|ggpht)/;
const FRAMES = process.env['TYL_VIDEO_FRAMES'];

const facadeOf = (page: Page) => page.locator('#video a.video-facade');
const iframeOf = (page: Page) => page.locator('#video iframe');

/** The page took the strip over: the demo slot leaves the prerendered state in the first browser render, and two frames later it is painted. */
async function hydrated(page: Page): Promise<void> {
  await expect(page.locator('[data-widget-host]')).not.toHaveAttribute('data-slot-state', 'prerender');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function openHome(page: Page, { width = 1440, height = 900, policy = false } = {}): Promise<void> {
  await page.setViewportSize({ width, height });
  if (policy) await underPolicy(page);
  await page.goto('/');
  await hydrated(page);
}

interface Seen { url: string; origin: string; type: string; sub: boolean; phase: 'before' | 'after' }

/** Every request of the context, with the phase it was made in. The event comes before routing, so a refused request is seen too. */
function track(context: BrowserContext): { seen: Seen[]; press: () => void } {
  const seen: Seen[] = [];
  let phase: Seen['phase'] = 'before';
  context.on('request', (r) => {
    const url = r.url();
    if (/^(data|blob):/.test(url)) return;
    let sub = false;
    try { sub = r.frame().parentFrame() !== null; } catch { sub = true; }
    seen.push({ url, origin: new URL(url).origin, type: r.resourceType(), sub, phase });
  });
  return { seen, press: () => { phase = 'after'; } };
}

const strangers = (seen: Seen[]) => seen.filter((s) => s.phase === 'before' && !ALLOWED.has(s.origin)).map((s) => s.url);

interface YoutubeStub { hits: number; referers: (string | undefined)[] }

async function stubYoutube(page: Page): Promise<YoutubeStub> {
  const log: YoutubeStub = { hits: 0, referers: [] };
  await page.route(`${EMBED_ORIGIN}/**`, async (route) => {
    log.hits++;
    log.referers.push((await route.request().allHeaders())['referer']);
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub-player</title>' });
  });
  return log;
}

/** Puts the facade in the middle of the window and waits until nothing (the sticky header) lies on its centre. */
async function aim(page: Page): Promise<void> {
  const facade = facadeOf(page);
  await facade.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(() => facade.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !!hit && el.contains(hit);
  }), 'the centre of the facade is the facade').toBe(true);
}

async function posterLoaded(page: Page): Promise<void> {
  await expect.poll(() => page.locator('#video img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), 'the still is loaded').toBe(true);
}

const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

/** The links that would open a connection before a press, and the scripts, that point outside the allowed origins. */
const foreignHints = (page: Page) => page.evaluate((allowed) => {
  const rels = ['preconnect', 'dns-prefetch', 'preload', 'prefetch', 'prerender', 'modulepreload'];
  const hrefs = [
    ...[...document.querySelectorAll<HTMLLinkElement>('link[rel]')].filter((l) => l.rel.split(/\s+/).some((r) => rels.includes(r))).map((l) => l.href),
    ...[...document.querySelectorAll<HTMLScriptElement>('script[src]')].map((s) => s.src),
  ];
  return hrefs.filter((h) => !allowed.includes(new URL(h, location.href).origin));
}, [...ALLOWED]);

async function section(page: Page, name: string): Promise<void> {
  if (!FRAMES) return;
  await facadeOf(page).or(iframeOf(page)).first().evaluate((el) => el.closest('section')!.scrollIntoView({ block: 'start', behavior: 'instant' }));
  const clip = await page.evaluate(() => {
    const r = document.querySelector('#video')!.getBoundingClientRect();
    return { x: 0, y: Math.max(0, r.y + window.scrollY - 120), width: document.documentElement.clientWidth, height: r.height + 240 };
  });
  await page.screenshot({ path: join(FRAMES, name), fullPage: true, clip, animations: 'disabled' });
}

for (const width of [1440, 390]) {
  test(`video S1 (${width}): until the press the page asks nobody but itself, the demo's origins and its own still`, async ({ page, context }) => {
    const net = track(context);
    await openHome(page, { width, height: width === 390 ? 844 : 900 });
    const facade = facadeOf(page);
    await expect(facade).toHaveCount(1);
    await aim(page);
    await posterLoaded(page);
    await facade.hover();
    await page.locator('#video').getByRole('link', { name: 'Watch on YouTube' }).hover();
    await facade.focus();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(strangers(net.seen), 'requests before any press').toEqual([]);
    await expect(iframeOf(page)).toHaveCount(0);
    await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);
    expect(await foreignHints(page), 'no connection hint and no script of another host').toEqual([]);
    const poster = await page.locator('#video img').evaluate((i: HTMLImageElement) => ({ src: i.currentSrc, width: i.naturalWidth }));
    const url = new URL(poster.src);
    expect(url.origin).toBe(BASE);
    expect(Object.values(HOME_VIDEO.poster) as string[]).toContain(url.pathname);
    expect(poster.width).toBeGreaterThan(0);
    expect(net.seen.filter((s) => new URL(s.url).pathname.startsWith('/video/')).length, 'one still is asked for, once').toBe(1);
  });
}

test('video S2: one press makes the player of youtube-nocookie in the place of the still, under the policy of the site, with the focus in it', async ({ page, context }) => {
  const net = track(context);
  const youtube = await stubYoutube(page);
  await openHome(page, { policy: true });
  const facade = facadeOf(page);
  await expect(facade).toHaveCount(1);
  await aim(page);
  await posterLoaded(page);
  expect(strangers(net.seen)).toEqual([]);
  const before = await box(page, '#video a.video-facade');
  const tall = (await box(page, '#video')).height;
  const at = page.url();
  net.press();
  await page.mouse.click(before.x + before.width / 2, before.y + before.height / 2);
  await expect(iframeOf(page)).toHaveCount(1);
  await expect.poll(() => youtube.hits, 'the player was asked for, so the policy let the frame through').toBe(1);
  const family = net.seen.filter((s) => s.phase === 'after' && GOOGLE_FAMILY.test(new URL(s.url).hostname));
  expect(family.map(({ url, type, sub }) => ({ url, type, sub }))).toEqual([{ url: PLAYER_URL, type: 'document', sub: true }]);
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
  expect(page.url()).toBe(at);
  await expect(facade).toHaveCount(0);
  await expect(page.locator('#video img')).toHaveCount(0);
  await expect(page.locator('#video-note')).toBeVisible();
  await expect(page.locator('#video p.more')).toBeVisible();
  const frame = iframeOf(page);
  await expect(frame).toHaveAttribute('title', NAME);
  await expect(frame).toHaveAttribute('src', PLAYER_URL);
  const allow = (await frame.getAttribute('allow'))!;
  for (const part of ['autoplay', 'encrypted-media', 'picture-in-picture', 'clipboard-write', 'accelerometer', 'gyroscope']) expect(allow).toContain(part);
  await expect(frame).toHaveAttribute('allowfullscreen', /.*/);
  for (const attr of ['referrerpolicy', 'sandbox', 'loading', 'srcdoc', 'tabindex', 'aria-hidden']) expect(await frame.getAttribute(attr), attr).toBeNull();
  expect(youtube.referers).toEqual([`${BASE}/`]);
  await expect.poll(() => page.evaluate(() => document.activeElement === document.querySelector('#video iframe')), 'the focus is in the player').toBe(true);
  const after = await box(page, '#video iframe');
  expect(before.width).toBeGreaterThan(0);
  expect(after.width).toBeGreaterThan(0);
  for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(after[side] - before[side]), side).toBeLessThanOrEqual(1);
  expect(Math.abs((await box(page, '#video')).height - tall), 'the section does not jump').toBeLessThanOrEqual(1);
});

test('video S3: control — the same press under a policy without the player origin is refused and reported', async ({ page }) => {
  const youtube = await stubYoutube(page);
  await underPolicy(page);
  const full = SITE_HEADERS['content-security-policy']!;
  const narrowed = full.replace(` ${EMBED_ORIGIN}`, '');
  // a page route registered later takes precedence over the one underPolicy put on the documents
  await page.route(`${BASE}/`, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), ...SITE_HEADERS, 'content-security-policy': narrowed } });
  });
  await openHome(page);
  await expect(facadeOf(page)).toHaveCount(1);
  expect(narrowed, 'the origin is in the policy of the site').not.toBe(full);
  await aim(page);
  await facadeOf(page).click();
  await expect.poll(() => page.evaluate(() => window.__csp.length)).toBeGreaterThan(0);
  const violations = await page.evaluate(() => window.__csp);
  expect(violations).toHaveLength(1);
  expect(violations[0]!.startsWith(`frame-src ${EMBED_ORIGIN}`), violations[0]).toBe(true);
  expect(youtube.hits).toBe(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`keyboard, ${scheme}`, () => {
    test.use({ colorScheme: scheme });
    test(`video S4 (${scheme}): Tab reaches the facade, its ring is seen, Enter starts the player and the focus goes into it`, async ({ page }) => {
      const youtube = await stubYoutube(page);
      await openHome(page);
      const facade = facadeOf(page);
      await expect(facade).toHaveCount(1);
      // from the link that stands right before the block: the next stop is the facade
      await page.locator('#how p.more a').focus();
      await page.keyboard.press('Tab');
      await expect(facade).toBeFocused();
      const ring = await facade.evaluate((el) => [getComputedStyle(el), getComputedStyle(el, '::after')]
        .map((s) => ({ style: s.outlineStyle, width: parseFloat(s.outlineWidth) })));
      expect(ring.some((r) => r.style !== 'none' && r.width >= 2), JSON.stringify(ring)).toBe(true);
      await page.keyboard.press('Enter');
      await expect(iframeOf(page)).toHaveAttribute('src', PLAYER_URL);
      await expect.poll(() => page.evaluate(() => document.activeElement === document.querySelector('#video iframe'))).toBe(true);
      await expect.poll(() => youtube.hits).toBe(1);
    });
  });
}

test('video S5: a press with a modifier key and the middle button keep the way of the browser', async ({ page }) => {
  await stubYoutube(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __vp: boolean[] };
    w.__vp = [];
    // after the handler of the page (bubbling): records what it did, then stops the browser itself, so no tab opens in the test
    for (const type of ['click', 'auxclick']) window.addEventListener(type, (e) => { w.__vp.push(e.defaultPrevented); e.preventDefault(); });
  });
  await openHome(page);
  const facade = facadeOf(page);
  await expect(facade).toHaveCount(1);
  await aim(page);
  const last = () => page.evaluate(() => (window as unknown as { __vp: boolean[] }).__vp.at(-1));
  await facade.click({ modifiers: ['ControlOrMeta'] });
  expect(await last(), 'the handler left a Ctrl/Cmd press to the browser').toBe(false);
  await expect(iframeOf(page)).toHaveCount(0);
  await facade.click({ button: 'middle' });
  expect(await last(), 'the handler left the middle button to the browser').toBe(false);
  await expect(iframeOf(page)).toHaveCount(0);
  await facade.click();
  expect(await last(), 'control: a plain press is taken by the page').toBe(true);
  await expect(iframeOf(page)).toHaveCount(1);
});

test('video S6: a press before the page is hydrated is kept and plays after it', async ({ page }) => {
  const youtube = await stubYoutube(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/main-*.js', async (route) => { await gate; await route.fallback(); });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/', { waitUntil: 'commit' });
  const facade = facadeOf(page);
  // the held script is let go also when a statement before the release fails, so no route is left hanging
  try {
    await expect(facade).toHaveCount(1);
    const at = page.url();
    await aim(page);
    await facade.click();
    expect(page.url(), 'the early press did not leave the page').toBe(at);
    await expect(iframeOf(page)).toHaveCount(0);
  } finally {
    release();
  }
  await hydrated(page);
  await expect(iframeOf(page)).toHaveCount(1);
  await expect.poll(() => youtube.hits).toBe(1);
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`phone, ${scheme}`, () => {
    test.use({ colorScheme: scheme, hasTouch: true, viewport: { width: 390, height: 844 } });
    test(`video S7 (390, ${scheme}): the frame is as wide as the screen and at least 200 high; a touch makes the player in the same place`, async ({ page }) => {
      await stubYoutube(page);
      await openHome(page, { width: 390, height: 844 });
      const facade = facadeOf(page);
      await expect(facade).toHaveCount(1);
      await aim(page);
      await posterLoaded(page);
      const client = await page.evaluate(() => document.documentElement.clientWidth);
      expect(client).toBe(390);
      const before = await box(page, '#video a.video-facade');
      expect(Math.abs(before.width - client)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(before.x)).toBeLessThanOrEqual(0.5);
      expect(before.height).toBeGreaterThanOrEqual(200);
      expect(Math.abs(before.height - (before.width * 9) / 16)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'nothing sticks out sideways').toBe(true);
      await section(page, `after-video-390-${scheme}.png`);
      await aim(page);
      const shown = await box(page, '#video a.video-facade');
      await facade.tap();
      await expect(iframeOf(page)).toHaveCount(1);
      const after = await box(page, '#video iframe');
      expect(after.width).toBeGreaterThanOrEqual(200);
      expect(after.height).toBeGreaterThanOrEqual(200);
      for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(after[side] - shown[side]), side).toBeLessThanOrEqual(1);
    });
  });
}

test('video S7b (320): the frame keeps at least 200 of height on a very narrow screen', async ({ page }) => {
  await openHome(page, { width: 320, height: 700 });
  const facade = facadeOf(page);
  await expect(facade).toHaveCount(1);
  await aim(page);
  const b = await box(page, '#video a.video-facade');
  expect(b.height).toBeGreaterThanOrEqual(200);
  expect(Math.abs(b.width - (await page.evaluate(() => document.documentElement.clientWidth)))).toBeLessThanOrEqual(0.5);
});

test('video S8 (1440): the frame is as wide as the column, 16:9', async ({ page }) => {
  await openHome(page);
  const facade = facadeOf(page);
  await expect(facade).toHaveCount(1);
  await aim(page);
  await posterLoaded(page);
  const column = await page.locator('#video .vc-wrap').evaluate((el) => {
    const s = getComputedStyle(el);
    return el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
  });
  const b = await box(page, '#video a.video-facade');
  expect(column).toBeGreaterThan(720);
  expect(Math.abs(b.width - column)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(b.height - (b.width * 9) / 16)).toBeLessThanOrEqual(1);
  await section(page, 'after-video-1440-light.png');
});

for (const scheme of ['light', 'dark'] as const) {
  for (const width of [390, 1440]) {
    test.describe(`colours, ${scheme} ${width}`, () => {
      test.use({ colorScheme: scheme });
      test(`video S9 (${width}, ${scheme}): the band, the Play mark and the hover`, async ({ page }) => {
        await openHome(page, { width, height: width === 390 ? 844 : 900 });
        const facade = facadeOf(page);
        await expect(facade).toHaveCount(1);
        await aim(page);
        await posterLoaded(page);
        await expect(page.locator('#video')).toHaveClass(/\bsec--alt\b/);
        const bg = (selector: string) => page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(await bg('#video')).toBe(await bg('#any-business'));
        expect(await bg('#video')).not.toBe(await bg('#how'));
        const accent = await page.evaluate(() => {
          const probe = document.createElement('span');
          probe.style.backgroundColor = 'var(--accent)';
          document.body.appendChild(probe);
          const value = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return value;
        });
        const style = (selector: string, prop: 'fill' | 'stroke') => page.locator(selector).evaluate((el, p) => getComputedStyle(el)[p], prop);
        expect(await style('#video .video-facade-icon rect', 'stroke'), 'the ring is the colour of the page').toBe(await bg('body'));
        expect(await style('#video .video-facade-icon rect', 'fill')).toBe(accent);
        // founder 03.12: the triangle is white, as on the frames
        expect(await style('#video .video-facade-icon path', 'fill')).toBe('rgb(255, 255, 255)');
        expect(await page.locator('#video img').evaluate((el) => getComputedStyle(el).objectFit)).toBe('cover');
        if (width === 1440) {
          const look = () => facade.evaluate((el) => [getComputedStyle(el.querySelector('rect')!).fill, getComputedStyle(el, '::after').backgroundColor].join(' / '));
          await page.mouse.move(0, 0);
          const rest = await look();
          await facade.hover();
          await expect.poll(look, 'the mouse over the frame is answered').not.toBe(rest);
          await page.mouse.move(0, 0);
          await expect.poll(look).toBe(rest);
          if (scheme === 'dark') await section(page, 'after-video-1440-dark.png');
        }
      });
    });
  }
}

test('video S10: after another page and back, the still is there again and nothing is asked of YouTube', async ({ page }) => {
  const youtube = await stubYoutube(page);
  await openHome(page);
  const facade = facadeOf(page);
  await expect(facade).toHaveCount(1);
  await aim(page);
  await facade.click();
  await expect(iframeOf(page)).toHaveCount(1);
  await expect.poll(() => youtube.hits).toBe(1);
  await page.locator('header.vc-nav a[href="/pricing"]').first().click();
  await expect(page).toHaveURL(`${BASE}/pricing`);
  await expect(page.locator('#video')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(`${BASE}/`);
  await expect(facade).toHaveCount(1);
  await expect(iframeOf(page)).toHaveCount(0);
  await hydrated(page);
  expect(youtube.hits).toBe(1);
  // the facade made in the browser (not by the server) keeps the press on the page too
  await aim(page);
  await facade.click();
  await expect(iframeOf(page)).toHaveCount(1);
  await expect.poll(() => youtube.hits).toBe(2);
  expect(page.url()).toBe(`${BASE}/`);
});

test('video S11: the frame keeps its shape when the still does not load, and the press still works', async ({ page }) => {
  await stubYoutube(page);
  await page.route(/\/video\/.*\.webp$/, (route) => route.abort());
  await openHome(page);
  const facade = facadeOf(page);
  await expect(facade).toHaveCount(1);
  await aim(page);
  const b = await box(page, '#video a.video-facade');
  expect(b.width).toBeGreaterThan(0);
  expect(Math.abs(b.height - (b.width * 9) / 16)).toBeLessThanOrEqual(1);
  await facade.click();
  await expect(iframeOf(page)).toHaveCount(1);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('video S12: the still is a link to YouTube, there is no player, and the page asks only itself', async ({ page, context }) => {
    const net = track(context);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const facade = facadeOf(page);
    await expect(facade).toHaveCount(1);
    await facade.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await posterLoaded(page);
    await expect(facade).toHaveAttribute('href', WATCH);
    await expect(page.locator('#video').getByRole('link', { name: 'Watch on YouTube' })).toHaveAttribute('href', WATCH);
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(strangers(net.seen)).toEqual([]);
  });
});
