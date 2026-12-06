import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ANY_VENDOR } from './comparison-pairs';
import { countClaims } from './claims-dictionary';
import { DECIDED_TIERS, RETIRED_PAIRS, TAX_LABEL_EN } from './price-decision-2026-11-25';

// TYL-OVERVIEW-ARTICLE (QUEUE Q1204-1): the article of the overview video, read from the built bytes (`npm run build` first). Until the video
// block of videos.ts is filled the article is a plain article: no player and no VideoObject. The comparison article and the home page are held
// here too, because the player became one component with inputs. LANDING_DIST and LANDING_ARTICLE point the mutation run at copies.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const SLUG = 'what-does-an-ai-booking-widget-do-2026';
const SOURCE = process.env['LANDING_ARTICLE'] ?? join(ROOT, 'src', 'assets', 'content', 'blog', `${SLUG}.mdx`);
const COMPARISON = 'which-booking-widget-for-your-website-2026';

/** The ten chapter titles of the published video (content-outbox/youtube/…/ep-typelessity-overview/upload/description.txt, 05.12), word for word. */
const CHAPTERS = [
  'What does a booking widget do — and what does an AI one add?',
  'How does a customer open the chat?',
  'What can a customer say by voice, on a phone?',
  'Where do the choices come from?',
  'What if she changes her mind, or the day is not free?',
  'Can she check everything before sending?',
  'Does it stay on topic — and which languages?',
  'Where does the booking go?',
  'How do you set it up and install it?',
  'Who is it for, what does it cost, what is planned?',
];

/** What this article must not say (the brief, v6 §5 and card §3): one pattern for each class. */
const FORBIDDEN: ReadonlyArray<readonly [name: string, pattern: RegExp]> = [
  ['consent', /\bconsent/i],
  ['GDPR', /GDPR/i],
  ['EU', /\bEU\b/],
  ['OpenAI', /OpenAI/i],
  ['Google', /Google/i],
  ['the button label of the next release', /AI assistant/i],
  ['a promise past the limit', /nothing is refused|not refused/i],
  ["another product's name", ANY_VENDOR],
];

/** The one sentence about consent that the founder chose on 05.12 (Q1205-2, 10:41, «A»): word for word, once, and nothing else about consent. */
const CONSENT_LINE = 'Before her first message, Typelessity asks for her consent; the film does not show that step.';
const OPENS = 'She taps a button in the corner of your site, and the chat opens.';

/** What of FORBIDDEN stands in `words`; the sentence CONSENT_LINE is let through once and whole, any other word «consent» stays found. */
const forbiddenIn = (where: string, words: string): string[] => {
  const rest = words.replace(CONSENT_LINE, ' ');
  return FORBIDDEN.filter(([, pattern]) => pattern.test(rest)).map(([name, pattern]) => `${where}: ${name} «${rest.match(pattern)![0]}»`);
};

const read = (rel: string): string => {
  const p = join(BROWSER, rel);
  if (!existsSync(p)) throw new Error(`${p} missing — run \`npm run build\` before this check.`);
  return readFileSync(p, 'utf8');
};
const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const overview = () => read(`blog/${SLUG}/index.html`);
/** The rendered text of the article: its body and its list of changes. */
const bodyHtml = () => (overview().match(/class="blog-post__body[^"]*"[\s\S]*?<\/markdown>/g) ?? []).join(' ');
const jsonLd = (html: string) =>
  [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .flatMap((m) => JSON.parse(m[1]) as Record<string, unknown> | Record<string, unknown>[]);
const still = (html: string) => html.match(/<img[^>]*video-facade-poster[^>]*>/)?.[0] ?? '';

test('the overview article has no player, no VideoObject and no empty trace of either while its video waits', () => {
  const html = overview();
  // the markup only: the page carries the styles of its component, and they name classes it does not use
  const markup = html.replace(/<style[\s\S]*?<\/style>/gi, '');
  const traces = ['video-facade', 'VideoObject', 'youtube-nocookie', 'ytimg', '<iframe', 'video-lead', 'video-note', 'app-home-video', 'blog-post__video', '/video/'];
  assert.deepEqual(traces.filter((t) => markup.includes(t)), []);
  assert.deepEqual(jsonLd(html).map((n) => n['@type']), ['Article']);
});

test('the headings are the ten chapters of the video in their order, then the limits and the FAQ', () => {
  const h2 = [...bodyHtml().matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]));
  assert.deepEqual(h2, [...CHAPTERS, 'What does it not do?', 'FAQ', 'What changed in this article']);
});

test('the first paragraph answers in 60 words at most, and the article says whose product it is', () => {
  const first = text(bodyHtml().match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
  const words = first.split(' ').filter(Boolean).length;
  assert.ok(words > 0 && words <= 60, `the first paragraph has ${words} words`);
  assert.ok(text(bodyHtml()).includes('Typelessity is our product, made by Webappski.'));
});

test('nothing the article must not say stands in its source or on its page', () => {
  const places = { source: readFileSync(SOURCE, 'utf8'), page: text(bodyHtml()) };
  const found: string[] = [];
  for (const [where, words] of Object.entries(places)) {
    assert.ok(words.length > 1000, `${where} is there to be read`);
    found.push(...forbiddenIn(where, words));
  }
  assert.deepEqual(found, []);
});

test('the article says that the chat asks for consent: one sentence, right after the tap that opens it, in the source and on the page', () => {
  const places = { source: readFileSync(SOURCE, 'utf8'), page: text(bodyHtml()) };
  for (const [where, words] of Object.entries(places)) {
    assert.ok(words.includes(`${OPENS} ${CONSENT_LINE}`), `${where}: the sentence about consent stands right after «${OPENS}»`);
    assert.equal((words.match(/consent/gi) ?? []).length, 1, `${where}: the word «consent» stands once`);
  }
});

test('the allowance is the one whole sentence: it twice, any other word «consent» and a changed sentence are still found', () => {
  assert.deepEqual(forbiddenIn('line', CONSENT_LINE), []);
  assert.equal(forbiddenIn('line', `${CONSENT_LINE} ${CONSENT_LINE}`).length, 1, 'the sentence twice');
  assert.equal(forbiddenIn('line', `${CONSENT_LINE} We ask for consent again at checkout.`).length, 1, 'another «consent»');
  assert.equal(forbiddenIn('line', CONSENT_LINE.replace('her consent', 'her consent to store her data')).length, 1, 'a changed sentence');
  assert.equal(forbiddenIn('line', `${CONSENT_LINE} Your data stays in the EU.`).length, 1, 'the sentence does not open the other classes');
});

test('no class of the claims dictionary, in the source and on the page', () => {
  assert.deepEqual(countClaims(readFileSync(SOURCE, 'utf8')), {});
  assert.deepEqual(countClaims(text(overview())), {});
});

test('the planned plugin is let through as one whole sentence only: a claim that it works today is counted', () => {
  const planned = 'Planned for January 2027: confirmation emails to your customer, and a WordPress plugin.';
  assert.deepEqual(countClaims(`${planned} ${planned}`), {});
  for (const claim of [`${planned} Typelessity works on WordPress today.`, planned.replace('plugin.', 'plugin that works today.'), 'A WordPress plugin is available.']) {
    assert.ok((countClaims(claim)['K6'] ?? 0) > 0, `K6 does not count «${claim}»`);
  }
});

test('the prices are the decided ones, each paid plan next to its price, with no tax label', () => {
  const words = text(bodyHtml());
  const pairs = [...words.matchAll(/\b(Starter|Pro|Enterprise)\b[^\w€]{0,6}(€[\d,]*\d)/g)].map((m) => `${m[1]} ${m[2]}`);
  const decided = DECIDED_TIERS.filter((t) => t.price > 0).map((t) => `${t.name} ${t.shown}`);
  assert.deepEqual([...new Set(pairs)].sort(), [...decided].sort());
  assert.deepEqual(RETIRED_PAIRS.filter(([name, amount]) => new RegExp(`\\b${name}\\b[^\\w€]{0,6}€${amount}(?![\\d,])`).test(words)), []);
  assert.equal(words.match(TAX_LABEL_EN)?.[0], undefined);
});

test('the comparison article: its still loads first, its VideoObject carries the @id of the page and no contentUrl', () => {
  const html = read(`blog/${COMPARISON}/index.html`);
  assert.match(still(html), /loading="eager"/);
  assert.match(still(html), /fetchpriority="high"/);
  const videos = jsonLd(html).filter((n) => n['@type'] === 'VideoObject');
  assert.equal(videos.length, 1);
  assert.equal(videos[0]['@id'], `${html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/)![1]}/#video`);
  assert.equal('contentUrl' in videos[0], false);
});

test('the home page keeps its still lazy', () => {
  const img = still(read('index.html'));
  assert.match(img, /loading="lazy"/);
  assert.doesNotMatch(img, /fetchpriority/);
});
