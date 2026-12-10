import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { follow, loadRoutes, respond } from './vercel-effective';
import { PRIVACY } from '../src/app/pages/privacy/privacy.content';
import { unmarkName } from './name-mark';

// L13 (legal L-2 / gate G-3): /privacy is a prerendered page of this domain — the bytes a crawler receives, read from dist/ (npm run build first).
// The wording is held by src/app/pages/privacy/privacy.content.spec.ts (unit tier); here: the page exists, is found (sitemap, footer of the home page
// and of an article), is indexable and canonical to itself, and /legal/privacy ends on it (legal F-4: the address «privacy» no longer leads to the contract between a business and its processor).
// LANDING_DIST points at another copy of dist/typelessity-landing/browser (the mutation run).
const DIST = process.env['LANDING_DIST'] ?? join(new URL('../', import.meta.url).pathname, 'dist/typelessity-landing/browser');
const read = (p: string) => {
  if (!existsSync(join(DIST, p))) throw new Error(`${p} missing in dist — run \`npm run build\` first`);
  return readFileSync(join(DIST, p), 'utf8');
};

test('/privacy: one h1, canonical to itself, indexable, a title and a description of its own', () => {
  const html = unmarkName(read('privacy/index.html'));
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<h1[^>]*>Privacy on typelessity\.com<\/h1>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/typelessity\.com\/privacy"/);
  assert.doesNotMatch(html, /name="robots"[^>]*noindex/);
  assert.match(html, /<title>Privacy notice for typelessity\.com — Typelessity<\/title>/);
  assert.match(html, /<meta name="description" content="What typelessity\.com collects about a visitor/);
});

/** The words a reader of the built page sees: tags out (a link keeps its text), the entities of the prerender decoded, one space. */
const seen = (html: string): string => html.replace(/<[^>]*>/g, '').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// TYL release round (test-design C1, R36): the paragraph about the YouTube video is read from the page that ships, not from the constant alone. The sentences the
// legal verdict turns on are written here; the whole paragraph is also compared with the one the product ships (privacy.content.ts), so a rendering that cuts it is red.
test('/privacy as built carries the paragraph about the YouTube video: the pages that show a player (the home page and two articles), nothing before the press, the nocookie host, consent by the press', () => {
  const html = read('privacy/index.html');
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]);
  const video = paragraphs.filter((x) => seen(x).startsWith('The video on this site.'));
  assert.equal(video.length, 1, 'one paragraph «The video on this site.» on the built page');
  const words = seen(video[0]!);
  for (const sentence of [
    'The home page and the articles Which booking widget for your website in 2026? and What does an AI booking widget do? show our videos from YouTube.',
    'Until you press play, the page shows a picture stored on this site, and your browser sends nothing to YouTube or Google.',
    "your browser loads YouTube's embedded player from www.youtube-nocookie.com",
    'you can block or delete what is stored in your browser\'s settings.',
    'We receive nothing from the player.',
    'we treat that press as your consent (GDPR Art. 6(1)(a))',
  ]) assert.ok(words.includes(sentence), `the built page lost: ${sentence}`);
  assert.match(video[0]!, /<a[^>]*href="\/blog\/which-booking-widget-for-your-website-2026"/, 'the article of the comparison video is a link');
  assert.match(video[0]!, /<a[^>]*href="\/blog\/what-does-an-ai-booking-widget-do-2026"/, 'the article of the overview video is a link');
  assert.match(video[0]!, /<a[^>]*href="https:\/\/policies\.google\.com\/privacy"/, 'Google Privacy Policy is a link');
  const source = PRIVACY.body.split('\n').find((line) => line.startsWith('**The video on this site.**'));
  assert.ok(source, 'privacy.content.ts has no paragraph about the video');
  assert.equal(words, source!.replace(/\*\*/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replaceAll('\\.', '.'), 'the built paragraph is not the paragraph of privacy.content.ts');
  assert.ok(seen(html).includes('The YouTube player, once you press play, is YouTube\'s own page in a frame: this policy does not apply to it, and it may load its typeface from Google.'), 'the sentence about the typeface of the player');
});

// Release round 03.12: GFM made an http:// link of the bare host name «www.youtube-nocookie.com» in the paragraph about the video. The name stays words.
test('/privacy as built: the paragraph about the video has no http:// link, and the name of the player host is plain text, not a link', () => {
  const video = [...read('privacy/index.html').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]!).filter((x) => seen(x).startsWith('The video on this site.'));
  assert.equal(video.length, 1);
  assert.doesNotMatch(video[0]!, /href="http:\/\//, 'an http:// link in the paragraph about the video');
  assert.doesNotMatch(video[0]!, /<a\b[^>]*>[^<]*youtube-nocookie/, 'the name of the host is a link');
  assert.ok(video[0]!.includes('from www.youtube-nocookie.com ('), 'the name of the host is not written as plain words');
});

test('/privacy is in the sitemap once, and the footer of the home page and of an article links to it', () => {
  const xml = read('sitemap.xml');
  assert.equal((xml.match(/<loc>https:\/\/typelessity\.com\/privacy<\/loc>/g) ?? []).length, 1);
  for (const page of ['index.html', 'blog/best-ai-booking-widgets-2026/index.html', 'privacy/index.html']) {
    assert.match(read(page), /<a[^>]*href="\/privacy"[^>]*>Privacy notice<\/a>/, `${page}: no footer link «Privacy notice» to /privacy`);
  }
});

// L13 round of judges (test-design L13-4, legal F-4): asked of the routes Vercel builds from vercel.json (@vercel/routing-utils, e2e/vercel-effective.ts), not of the raw
// `redirects` list — a rule of `routes` or a pattern that happened to cover /privacy would not be seen by a search of `source` strings.
test('/legal/privacy ends on /privacy (a 308), not on the DPA; /privacy and /privacy/ behave: the page is a file of dist/, the slash form is one 308 away', () => {
  const routes = loadRoutes();
  const legal = respond(routes, '/legal/privacy');
  assert.equal(legal.status, 308, '/legal/privacy is a permanent redirect');
  assert.equal(legal.location, '/privacy', '/legal/privacy ends on the notice of this site, no longer on the contract (legal F-4)');
  assert.doesNotMatch(String(legal.location), /dpa-typelessity/);
  assert.equal(respond(routes, '/privacy').status, undefined, '/privacy is not redirected: a file of dist/ answers');
  const slash = respond(routes, '/privacy/');
  assert.equal(slash.status, 308, '/privacy/ is not a second address of the page');
  assert.equal(slash.location, '/privacy');
  const chained = follow(routes, '/legal/privacy/');
  assert.equal(chained.path, '/privacy', 'the slash form of the old address also ends on /privacy');
  assert.equal(chained.answer.status, undefined);
});
