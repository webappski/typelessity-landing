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

/** TYL-VIDEO-UP: the page from its top down to the end of the band (+120 px), the pair of frames «before / after» for the founder (owner.md). S9 calls it before its statements, so a red build still leaves its frame. */
async function pageToBand(page: Page, name: string): Promise<void> {
  if (!FRAMES) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  const clip = await page.evaluate(() => ({ x: 0, y: 0, width: document.documentElement.clientWidth, height: Math.max(...['#video', '[data-ty-chain]'].map((q) => (q === '#video' ? document.querySelector(q)! : document.querySelector(q)!.closest('section')!).getBoundingClientRect().bottom)) + window.scrollY + 120 }));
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
      // TYL-VIDEO-UP (founder 06.12, place B): the block stands right under the Webappski strip, which is the last thing of the hero. From the last link of
      // the strip (the question of line 2, since TYL-PLAIN-WORDS the strip has no button) ONE Tab is the facade: nothing sits between them, and the facade is not inside the hero.
      await page.locator('[data-testid="free-pilot-offer"] a.pilot-offer__ask:visible').focus();
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return { inHero: !!el.closest('.hero'), facade: el.matches('#video a.video-facade'), label: `${el.tagName.toLowerCase()}.${el.className} ${(el as HTMLAnchorElement).getAttribute?.('href') ?? ''}` };
      });
      expect(stop.facade, `one Tab from the last link of the strip is the facade, the focus is on: ${stop.label}`).toBe(true);
      expect(stop.inHero, 'the facade is outside the hero').toBe(false);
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
        await pageToBand(page, `page-${width}-${scheme}.png`);
        await expect(page.locator('#video')).toHaveClass(/\bsec--alt\b/);
        const bg = (selector: string) => page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor);
        const token = (name: string) => page.evaluate((n) => {
          const probe = document.createElement('span');
          probe.style.backgroundColor = `var(--${n})`;
          document.body.appendChild(probe);
          const value = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return value;
        }, name);
        // TYL-VIDEO-UP (place B): the band stands between the hero (it ends with the Webappski strip) and «Behind the chat», and both of them are bare. Only the band is painted
        // (the colour of --bg2, which is not the colour of the page), and one hair line of --line parts it from the block under it; the hero ends without a line of its own, the line above the band is the band's own.
        const band = await token('bg2');
        const line = await token('line');
        expect(band, 'the band is not the colour of the page').not.toBe(await token('bg'));
        expect(await bg('#video')).toBe(band);
        expect(await bg('body')).toBe(await token('bg'));
        const around = await page.evaluate(() => {
          const video = document.querySelector('#video')!;
          const side = (el: Element | null) => { const s = getComputedStyle(el!); return { cls: (el as HTMLElement).className, bg: s.backgroundColor, top: `${s.borderTopWidth} ${s.borderTopColor}`, bottom: s.borderBottomWidth }; };
          return { before: side(video.previousElementSibling), band: side(video), after: side(video.nextElementSibling) };
        });
        expect(around.before.cls, 'the hero stands right above the band').toMatch(/\bhero\b/);
        expect(around.before.bg, 'the hero is bare').toBe('rgba(0, 0, 0, 0)');
        expect(around.before.bottom, 'the hero ends without a line').toBe('0px');
        expect(around.band.top, 'the line above the band').toBe(`1px ${line}`);
        expect(around.after.cls, '«Behind the chat» stands right under the band, a section as every block of the page').toBe('sec');
        expect(around.after.bg, '«Behind the chat» is bare').toBe('rgba(0, 0, 0, 0)');
        expect(around.after.top, 'the line between the band and «Behind the chat»').toBe(`1px ${line}`);
        expect(await page.locator('#video + section.sec > .vc-wrap > .chain[data-ty-chain]').count(), 'the section under the band holds the chain, in its own wrap').toBe(1);
        const accent = await token('accent');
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

// ── TYL-VIDEO-UP (founder 06.12): the block stands right under the hero ───────────────────────────────────────────────────────────────────────
// S13 prints where the top of the block and of the frame lie, and the layout shift of the page (the table for the founder, on the build before the move and on the build after it), and only then
// asserts; one test per size, so that a red build prints every size. The woff2 files never arrive, as in free-ai-visibility-pilot.pw.ts: the swap of the page's own font is the one layout shift
// that depends on the machine (l15-font-cls.pw.ts holds it), and here it would only be noise in a number that must be exact.

interface VideoShiftWindow { __videoShifts: { value: number; inVideo: boolean }[]; __cls: number }

async function openWatched(page: Page, width: number, height: number): Promise<void> {
  await underPolicy(page);
  await page.route((url) => url.hostname === 'localhost' && url.pathname.endsWith('.woff2'), (route) => route.abort());
  await page.addInitScript(() => {
    const w = window as unknown as VideoShiftWindow;
    w.__videoShifts = [];
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources?: { node: Node | null }[] }[]) {
          if (e.hadRecentInput) continue;
          w.__videoShifts.push({ value: e.value, inVideo: (e.sources ?? []).some((s) => { const el = s.node instanceof Element ? s.node : s.node?.parentElement; return !!el?.closest('#video'); }) });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch { /* an engine without layout-shift: the statements below fail on the missing list */ }
  });
  await openHome(page, { width, height });
}

/** Where the block lies (document coordinates, before any scroll of the test) and what stands around it. Null-safe: a build without the block still prints. */
const topsOf = (page: Page) => page.evaluate(() => {
  const edge = (el: Element | null | undefined, side: 'top' | 'bottom') => (el ? Math.round((el.getBoundingClientRect()[side] + window.scrollY) * 10) / 10 : null);
  const hero = document.querySelector('section.hero');
  const video = document.querySelector('#video');
  const chain = document.querySelector('[data-ty-chain]');
  const chainSec = chain?.closest('section') ?? null;
  const whatSec = chainSec?.nextElementSibling ?? null;
  const padTop = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).paddingTop) : null);
  return {
    vh: window.innerHeight,
    heroNext: hero?.nextElementSibling?.id ?? null,
    heroTop: edge(hero, 'top'),
    heroBottom: edge(hero, 'bottom'),
    chainInHero: chainSec?.classList.contains('hero') ?? null,
    chainPadTop: padTop(chainSec),
    whatPadTop: padTop(whatSec),
    chainOffset: chain && chainSec ? Math.round((chain.getBoundingClientRect().top - chainSec.getBoundingClientRect().top) * 10) / 10 : null,
    videoTop: edge(video, 'top'),
    videoBottom: edge(video, 'bottom'),
    nextTop: edge(video?.nextElementSibling, 'top'),
    facadeTop: edge(document.querySelector('#video a.video-facade'), 'top'),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    cls: (window as unknown as VideoShiftWindow).__cls,
  };
});

function printTops(width: number, height: number, t: Awaited<ReturnType<typeof topsOf>>): void {
  const text = `TYL-VIDEO-UP top ${width}x${height} heroTop=${t.heroTop} heroBottom=${t.heroBottom} chainPadTop=${t.chainPadTop} videoTop=${t.videoTop} facadeTop=${t.facadeTop} vh=${t.vh} screens=${t.facadeTop === null ? 'none' : (t.facadeTop / t.vh).toFixed(2)} cls=${t.cls}`;
  console.log(text);
  test.info().annotations.push({ type: 'top', description: text });
}

const shiftsInVideo = (page: Page) => page.evaluate(() => (window as unknown as VideoShiftWindow).__videoShifts.filter((s) => s.inVideo));
const twoFrames = (page: Page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

for (const [width, height] of [[390, 844], [412, 823], [1350, 940], [1440, 900]] as const) {
  test(`video S13 (${width}x${height}): the block is the section right under the hero (it ends with the Webappski strip), «Behind the chat» is a section of its own under it, seam to seam, its frame is below the first screen, and nothing in it moves`, async ({ page }) => {
    await openWatched(page, width, height);
    const t = await topsOf(page);
    printTops(width, height, t);
    expect(t.heroNext, 'the section right under the hero').toBe('video');
    expect(Math.abs(t.videoTop! - t.heroBottom!), 'no gap and no overlap between the hero and the band').toBeLessThanOrEqual(1);
    expect(Math.abs(t.nextTop! - t.videoBottom!), 'no gap and no overlap between the band and the block under it').toBeLessThanOrEqual(1);
    // (2b) TYL-VIDEO-UP, place B: «Behind the chat» is a section as every block of the page: the room above it is the room of the section (as above «What it is»), no margin of its own on top of it
    expect(t.chainInHero, 'the chain is no longer inside the hero').toBe(false);
    expect(t.chainPadTop, 'the section of «Behind the chat» has the top room of «What it is»').toBe(t.whatPadTop);
    expect(Math.abs(t.chainOffset! - 1 - t.chainPadTop!), 'the chain starts at the top room of its section, one hair line above it: no extra 56 px').toBeLessThanOrEqual(1);
    expect(t.facadeTop!, 'the top of the frame lies below the first screen, so its still stays lazy (above it is a question for the founder, not a change of the attribute)').toBeGreaterThanOrEqual(t.vh);
    expect(t.overflow, 'no sideways scroll').toBeLessThanOrEqual(0);
    // FL-124: the page's own layout shift is 0 at these two sizes; at the other two it is only printed
    if ((width === 390 && height === 844) || (width === 1440 && height === 900)) expect(t.cls, `CLS of the page at ${width}x${height}`).toBeLessThanOrEqual(0);
    await aim(page);
    await posterLoaded(page);
    await twoFrames(page);
    expect(await shiftsInVideo(page), 'nothing inside the block moves once its frame is looked at and its still has come').toEqual([]);
  });
}

// The sizes the CLS guards of the page use (free-ai-visibility-pilot.pw.ts, l15-font-cls.pw.ts) and a very tall window: only printed, for the table of the founder.
for (const [width, height] of [[1440, 844], [1280, 800], [768, 1024], [2560, 1440]] as const) {
  test(`video S13p (${width}x${height}): where the block lies, printed and not asserted`, async ({ page }) => {
    await openWatched(page, width, height);
    printTops(width, height, await topsOf(page));
  });
}

test('video S13c (control, 1440x900): when the hero grows over the block the observer sees a shift inside it, so "nothing moves" above is not empty by construction', async ({ page }) => {
  await openWatched(page, 1440, 900);
  await aim(page);
  await posterLoaded(page);
  // A visitor has the scroll anchoring of the browser, which keeps the block in place when what stands above it grows; the control takes it off, or the block would not move on the screen at all.
  await page.evaluate(() => {
    document.documentElement.style.overflowAnchor = 'none';
    document.body.style.overflowAnchor = 'none';
    (window as unknown as VideoShiftWindow).__videoShifts.length = 0;
    document.querySelector<HTMLElement>('section.hero')!.style.paddingBottom = '96px';
  });
  await twoFrames(page);
  expect((await shiftsInVideo(page)).length, 'the observer sees the block move when the hero above it grows by 40 px').toBeGreaterThan(0);
});

/** The attributes of the image of a still in the HTML a server makes, by name. */
const attrOfTag = (tag: string, name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/**
 * TYL-RED-FIX 2.9: the image of the still of a facade that the browser made (a step from another page) has the same `src`, `srcset` and `sizes` as the one of the prerendered page, the picture
 * is decoded, and the still is asked for exactly once after the step. The values are read from the HTML the server sends for `/`, so a directive that writes nothing (no still at all) or
 * another value than the server's is red.
 */
async function stillMadeInTheBrowserIsComplete(page: Page): Promise<void> {
  const served = await (await page.request.get('/')).text();
  const tag = /<img\b[^>]*\bvideo-facade-poster\b[^>]*>/.exec(served)?.[0];
  expect(tag, 'the prerendered page has the image of the still').toBeTruthy();
  const want = { src: attrOfTag(tag!, 'src'), srcset: attrOfTag(tag!, 'srcset'), sizes: attrOfTag(tag!, 'sizes') };
  expect(want.src && want.srcset && want.sizes, 'the server writes the three attributes').toBeTruthy();
  const img = page.locator('#video img.video-facade-poster');
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute('src', want.src!);
  await expect(img).toHaveAttribute('srcset', want.srcset!);
  await expect(img).toHaveAttribute('sizes', want.sizes!);
  await posterLoaded(page);
  expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth), 'the still is decoded').toBeGreaterThan(0);
}

test('video S10: after another page and back, the still is there again and nothing is asked of YouTube', async ({ page, context }) => {
  const net = track(context);
  const youtube = await stubYoutube(page);
  await openHome(page);
  const facade = facadeOf(page);
  await expect(facade).toHaveCount(1);
  await aim(page);
  await facade.click();
  await expect(iframeOf(page)).toHaveCount(1);
  await expect.poll(() => youtube.hits).toBe(1);
  const stills = () => net.seen.filter((x) => new URL(x.url).pathname.startsWith('/video/')).length;
  const askedBeforeTheStep = stills();
  await page.locator('header.vc-nav a[href="/pricing"]').first().click();
  await expect(page).toHaveURL(`${BASE}/pricing`);
  await expect(page.locator('#video')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(`${BASE}/`);
  await expect(facade).toHaveCount(1);
  await expect(iframeOf(page)).toHaveCount(0);
  await hydrated(page);
  expect(youtube.hits).toBe(1);
  // TYL-RED-FIX 2.9 (R59 / R67 p.3): this facade was made in the browser, not by the server, so the still carries what the server writes only because the directive of the still wrote it
  // (a facade without `src` shows no still at all). The three attributes are compared with the ones of the prerendered page, read from the server, not typed here.
  await stillMadeInTheBrowserIsComplete(page);
  expect(stills() - askedBeforeTheStep, 'the still is asked for once after the step: the browser made the image and the directive wrote its sources').toBe(1);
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
