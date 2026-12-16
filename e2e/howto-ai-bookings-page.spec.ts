import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import matter from 'gray-matter';
import { ANY_VENDOR, BASE_EN_SLUGS } from './comparison-pairs';
import { countClaims } from './claims-dictionary';
import { unmarkName } from './name-mark';
import { EMBED_SNIPPET } from '../src/app/core/integrations/embed-snippet';
import { STABLE_KEYS, branchStrings, choiceTitleKey, guidedStepKey, liveStrings, portalHead, portalOrder, type StableName } from './portal-labels';

// TYL-PAGE-HOWTO-AI-BOOKINGS (Q1215-4, VIS-3, 2026-12-15): the page that answers «How can I use AI to take appointment bookings?» —
// /blog/how-to-take-appointment-bookings-with-ai — as a reader and a crawler receive it, read from the built bytes (`npm run build` first).
// Guards G1–G7 of the card (pending-review/2026-12-15/TYL-PAGE-HOWTO-AI-BOOKINGS/card.md §4). Every guard has a mutant (mutants.sh of the card): one change, this spec red.
//   LANDING_DIST      another copy of dist/typelessity-landing/browser (the mutation run);
//   LANDING_BLOG_DIR  another copy of src/assets/content/blog;
//   TY_PORTAL_ROOT / PORTAL_EN_JSON / PORTAL_FLOWS_TS   the portal, as e2e/portal-labels.ts reads it (the words and the order of its screens are READ, not typed here);
//   TY_PRODUCT_ROOT   the product clone (default ~/Projects/typelessity): the host of the widget in the code block is read from it, as e2e/free-widget-page.spec.ts does.
// What this spec does not hold: how the screens of the live cabinet LOOK behind the sign-in (the words are proved by the public en.json, the order by the code of the portal, the picture is not);
// whether a new owner is offered the card «Start from your website» (that is why the page says «if the portal offers it»); whether an AI engine cites the page (a paid measurement).

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = process.env['LANDING_BLOG_DIR'] ?? join(ROOT, 'src', 'assets', 'content', 'blog');
const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');
const SITE = 'https://typelessity.com';

const SLUG = 'how-to-take-appointment-bookings-with-ai';
const TITLE = 'How can I use AI to take appointment bookings?';
const DESCRIPTION = 'A chat on your website takes a booking from what the customer says and sends you the request. Typelessity does it in six steps; it is not a calendar.';
const SUFFIX = ' — Typelessity';
const PAGE = `blog/${SLUG}/index.html`;
const OVERVIEW = '/blog/what-does-an-ai-booking-widget-do-2026';
const PORTAL_LINK = 'https://webappski.com/en/portal/login?start=typelessity&utm_source=typelessity.com&utm_medium=blog&utm_content=howto-ai-bookings-inline';
const H2_RECORDED = 'What does a booking look like?';
const H2_BORDER = 'What does it not do?';
const READ_DATE = '15 December 2026';
const STEPS = 6;

interface Quote { turn: number; who: 'chat' | 'client'; text: string; overviewCount: number }
interface Fixture { source: string; sha256: string; recorded: string; mode: string; overviewArticle: string; quotes: Quote[]; excluded: { turn: number; reason: string }[] }
const fixture = JSON.parse(readFileSync(join(ROOT, 'e2e', 'fixtures', 'howto-recorded-dialogue.json'), 'utf8')) as Fixture;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 2026-12-04 → «4 December 2026» */
const longDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(unmarkName(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** what stands between quotation marks, straight or curly */
const quotesOf = (s: string) => [...s.matchAll(/["“„]([^"”“]+)["”“]/g)].map((m) => m[1].trim());

function read(rel: string): string {
  const p = join(DIST, rel);
  assert.ok(existsSync(p), `${p} missing — the page is not in the build (run \`npm run build\` after the article is written)`);
  return readFileSync(p, 'utf8');
}

let html = '';
let body = '';
/** the body without links, code and pre: what a reader sees as plain words */
let plain = '';
/** the part of the body under one h2, up to the next h2 */
function section(h2: string): string {
  const parts = body.split(/<h2[^>]*>/);
  const hits = parts.slice(1).filter((p) => text(p.split('</h2>')[0]) === h2);
  assert.equal(hits.length, 1, `the page has ${hits.length} sections «${h2}», not one`);
  return hits[0].split('</h2>').slice(1).join('</h2>');
}
before(() => {
  html = read(PAGE);
  // from the end of the opening tag of the body: the attribute text (class="…") is no part of the words of the article
  body = html.match(/class="blog-post__body"[^>]*>([\s\S]*?<\/markdown>)/)?.[1] ?? '';
  assert.ok(body.length > 0, 'the page has no article body');
  plain = body.replace(/<a\b[\s\S]*?<\/a>/g, ' ').replace(/<code\b[\s\S]*?<\/code>/g, ' ').replace(/<pre\b[\s\S]*?<\/pre>/g, ' ');
});

test('G1 the steps are the screens of the cabinet: one list of six, every step names a screen in the words and the order of the portal', (t) => {
  t.diagnostic(`portal origin/main ${portalHead()} (${process.env['TY_PORTAL_ROOT'] ?? '~/Projects/webappka'})`);
  const live = liveStrings();
  const branch = branchStrings();
  const labels = new Map<StableName, string>();
  for (const [name, key] of Object.entries(STABLE_KEYS) as [StableName, string][]) {
    const v = live[key];
    assert.ok(typeof v === 'string' && v.length > 0, `the live cabinet has no string ${key} (the portal renamed or dropped it): read the page against the screen again`);
    assert.equal(branch[key], v, `${key}: the live cabinet says «${v}», the working tree of the portal says «${String(branch[key])}» — the next release of the portal changes this screen; read the page again when it is out`);
    labels.set(name, v);
  }
  const lists = [...body.matchAll(/<ol\b[\s\S]*?<\/ol>/g)].map((m) => m[0]);
  assert.equal(lists.length, 1, `the page has ${lists.length} numbered lists, not one`);
  const items = [...lists[0].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  assert.equal(items.length, STEPS, `the list has ${items.length} steps, not ${STEPS}`);
  assert.ok(!/<pre\b/.test(lists[0]), 'a code block stands inside the list (a new pattern); the block goes after the list');
  assert.ok(body.indexOf('<pre') > body.indexOf('</ol>'), 'the code block does not stand after the list');
  const known = new Set(labels.values());
  items.forEach((li, i) => {
    const quoted = quotesOf(text(li));
    assert.ok(quoted.length >= 1, `step ${i + 1} names no screen of the cabinet between quotation marks`);
    for (const q of quoted) assert.ok(known.has(q), `step ${i + 1} quotes «${q}», which is no label of the cabinet (e2e/portal-labels.ts STABLE_KEYS)`);
  });
  // every quotation on the page, outside the recorded conversation, is a label
  const recorded = section(H2_RECORDED);
  // the code block holds quotation marks of its own (the attributes of the two lines), they are not labels
  const outside = body.replace(recorded, ' ').replace(/<pre\b[\s\S]*?<\/pre>/g, ' ');
  for (const q of quotesOf(text(outside))) assert.ok(known.has(q), `the page quotes «${q}», which is no label of the cabinet`);
  // every label of the list is used (a key nobody quotes is dead weight)
  const used = new Set(quotesOf(text(outside)));
  for (const [name, v] of labels) assert.ok(used.has(v), `the label «${v}» (${name}) is in STABLE_KEYS and no step quotes it`);
  // the order: the three roads as the cards stand on the choice screen; the four screens as the step-by-step road goes through them
  const order = portalOrder();
  const place = (li: string, wanted: string[], what: string) => {
    const at = wanted.map((w) => text(li).indexOf(`"${w}"`) >= 0 ? text(li).indexOf(`"${w}"`) : text(li).indexOf(`“${w}”`));
    at.forEach((p, j) => assert.ok(p >= 0, `${what}: «${wanted[j]}» is not named between quotation marks`));
    for (let j = 1; j < at.length; j++) assert.ok(at[j] > at[j - 1], `${what}: «${wanted[j]}» stands before «${wanted[j - 1]}», the portal has them the other way round`);
  };
  place(items[1], order.choices.map((c) => live[choiceTitleKey(c)]), 'step 2 (the roads, in the order of CHOICES)');
  place(items[2], order.guided.map((s) => live[guidedStepKey(s)]), 'step 3 (the screens, in the order of GUIDED_FILL_KEYS)');
  assert.deepEqual(order.guided, ['brand', 'fields', 'backend', 'messages'], 'the step-by-step road of the portal changed its screens: the page names four');
});

function product(rel: string): string {
  const p = join(PRODUCT_ROOT, rel);
  assert.ok(existsSync(p), `no source of the product: ${p}; set TY_PRODUCT_ROOT or clone the repository`);
  return readFileSync(p, 'utf8');
}

test('G2 the code block is the code the portal hands out; «two lines» only beside «config»; no one line, no package', () => {
  const pre = body.match(/<pre\b[\s\S]*?<\/pre>/)?.[0] ?? '';
  assert.ok(pre.length > 0, 'the page has no code block');
  assert.equal((body.match(/<pre\b/g) ?? []).length, 1, 'the page has more than one code block');
  const code = decode(pre.replace(/<[^>]+>/g, '')).trim();
  assert.equal(code, EMBED_SNIPPET, 'the code block is not the embed code of /install (src/app/core/integrations/embed-snippet.ts)');
  const host = /WIDGET_SCRIPT_URL\s*=\s*'([^']+)'/.exec(product('packages/api/src/lib/embed-code.ts'))?.[1];
  assert.ok(host, 'the product no longer has the shape this guard reads: WIDGET_SCRIPT_URL in embed-code.ts');
  assert.ok(code.includes(`src="${host}"`), `the code block does not carry the host of the product: ${host}`);
  const words = text(body);
  const sentences = words.split(/(?<=[.!?])\s+/);
  const twoLines = sentences.filter((s) => /\b(two|2) lines\b/i.test(s));
  assert.ok(twoLines.length >= 1, 'the page does not say «two lines»');
  for (const s of twoLines) assert.ok(/\bconfig\b/i.test(s), `«two lines» stands in a sentence with no «config»: «${s.slice(0, 80)}»`);
  assert.ok(/after your config is published|once your config is published/i.test(words), 'the page does not say that the code works after the config is published');
  assert.doesNotMatch(words, /\bone[- ]line\b|one line of code|\bnpm (i|install)\b|@typelessity\/widget|cdn\.typelessity\.com/i, 'a form of the install that does not exist is printed');
});

test('G3 the example conversation is the recorded one: every quotation a sentence of the recording, dated, marked made-up and synthetic, linked to the overview that holds more of it', () => {
  assert.match(fixture.sha256, /^[0-9a-f]{16}$/, 'the fixture has no sha256 of take.json (python3 -I fixture-check.py of the card)');
  assert.equal(fixture.mode, 'live', 'the fixture is not of a live recording');
  assert.ok(fixture.source.endsWith('take.json') && fixture.quotes.length >= 1, 'the fixture has no source or no quotations');
  const sec = section(H2_RECORDED);
  const words = text(sec);
  const allowed = new Set(fixture.quotes.map((q) => q.text));
  const quoted = quotesOf(words);
  assert.ok(quoted.length >= 2, 'the example holds fewer than two quotations of the recording');
  for (const q of quoted) assert.ok(allowed.has(q), `the example quotes «${q}», which is no sentence of the recording (e2e/fixtures/howto-recorded-dialogue.json)`);
  assert.ok(words.includes(longDate(fixture.recorded)), `the example does not say when it was recorded: «${longDate(fixture.recorded)}»`);
  assert.match(words, /made-up/i, 'the example does not say that the business is made up');
  assert.match(words, /synthetic/i, 'the example does not say that the voice of the customer is synthetic');
  assert.match(words, /one recording/i, 'the example does not say that it is one recording and the wording can differ');
  assert.ok(sec.includes(`href="${OVERVIEW}"`), 'the example does not link the overview of the recording');
  // The overview holds other steps of the recording, not all of it (code review of the round, CR-1 and TS-1): the count of each quotation there is
  // the one of the fixture, and the paragraph that links it claims no completeness.
  const overview = readFileSync(join(ROOT, fixture.overviewArticle), 'utf8');
  for (const q of fixture.quotes) assert.equal(overview.split(q.text).length - 1, q.overviewCount, `«${q.text}» in the overview article`);
  const linking = [...sec.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]!).filter((x) => x.includes(`href="${OVERVIEW}"`));
  assert.equal(linking.length, 1, 'one paragraph links the overview');
  assert.doesNotMatch(text(linking[0]!), /\b(every|full|whole|entire|complete|all)\b/i, 'the link says the overview holds the whole conversation');
  assert.doesNotMatch(text(body), /Booking Confirmed|\bI confirm\b|before I confirm|confirm the appointment/i, 'a line of the chat that confirms a booking is quoted or printed');
});

test('G4 the border of the product: one section, it passes on a request and does not confirm; no payments, schedules, medical bookings', () => {
  const sec = text(section(H2_BORDER));
  assert.match(sec, /does not confirm/i, 'the border does not say that the product does not confirm a booking');
  assert.match(sec, /payment/i, 'no payments in the border');
  assert.match(sec, /schedule/i, 'no staff schedules in the border');
  assert.match(sec, /medical|health/i, 'no medical bookings in the border');
  assert.match(sec, /email/i, 'the border does not say what arrives without a booking system (an email)');
  assert.doesNotMatch(text(body), /(?<!\bnot\s)(?<!\bnever\s)\bconfirms?\s+(your|the|a)\s+(booking|appointment)s?\b/i, 'the page says the product confirms a booking');
});

test('G5 no figure and no other service on the page; ChatGPT and Claude only in the sentence of step 2; the links are the portal, /install, /install#embed (Q1215-6), /demo and the overview', () => {
  const quotes = fixture.quotes.map((q) => q.text);
  let words = text(plain);
  for (const q of quotes) words = words.split(q).join(' ');
  words = words.replace(new RegExp(longDate(fixture.recorded), 'g'), ' ').replace(new RegExp(READ_DATE, 'g'), ' ').replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ');
  assert.deepEqual([...words.matchAll(/\d[\d,.]*/g)].map((m) => m[0]), [], 'a figure stands in the plain words (a limit, a price, a count of minutes)');
  const all = text(body);
  assert.doesNotMatch(all, ANY_VENDOR, 'a vendor of the list of the landing is named');
  assert.doesNotMatch(all, /Setmore|Picktime|CommonNinja|Common Ninja|Square|Closebot|Chatspark/i, 'another service is named');
  assert.equal((text(plain).match(/ChatGPT|Claude/g) ?? []).length, 2, 'ChatGPT and Claude are named once each, in one sentence');
  assert.ok(/copy our message into ChatGPT or Claude/i.test(text(plain)), 'ChatGPT and Claude are named outside the sentence «copy our message into ChatGPT or Claude»');
  const hrefs = [...body.matchAll(/href="([^"]+)"/g)].map((m) => decode(m[1]));
  const external = [...new Set(hrefs.filter((h) => /^https?:\/\//.test(h) && !h.startsWith(SITE)))];
  assert.deepEqual(external, [PORTAL_LINK], 'the external links of the page are not exactly the one into the portal, with its utm_content');
  const portal = new RegExp(`<a\\b[^>]*href="${PORTAL_LINK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '(?:&|&amp;)')}"[^>]*>([\\s\\S]*?)</a>`).exec(body);
  assert.ok(portal, 'no link into the portal');
  assert.match(text(portal[1]), /account/i, 'the link into the portal does not name the account');
  const internal = [...new Set(hrefs.filter((h) => h.startsWith('/')))];
  for (const must of ['/install', '/demo', OVERVIEW]) assert.ok(internal.includes(must), `no link to ${must}`);
  for (const h of internal) assert.ok(['/install', '/install#embed', '/demo', OVERVIEW, '/blog/which-booking-widget-for-your-website-2026'].includes(h), `a link to ${h}, which the card does not allow`);
});

test('G6 the page is registered: the two lists, the files, the manifest, the sitemap with its date, the blog list', () => {
  assert.ok(BASE_EN_SLUGS.includes(SLUG), 'e2e/comparison-pairs.ts: the slug is not in BASE_EN_SLUGS');
  const written = readFileSync(join(ROOT, 'e2e', 'blog-articles.spec.ts'), 'utf8');
  for (const literal of [SLUG, TITLE, DESCRIPTION]) assert.ok(written.includes(literal), `e2e/blog-articles.spec.ts: BASE_PAGES has no «${literal.slice(0, 50)}…»`);
  const file = join(BLOG_DIR, `${SLUG}.mdx`);
  assert.ok(existsSync(file), `${file} is missing`);
  const fm = matter(readFileSync(file, 'utf8')).data as Record<string, unknown>;
  assert.equal(fm['title'], TITLE);
  assert.equal(fm['description'], DESCRIPTION);
  assert.ok(String(fm['description']).length <= 155, 'the description is longer than 155 characters');
  assert.ok(`${TITLE}${SUFFIX}`.length <= 60, 'the title tag is longer than 60 characters');
  assert.equal(fm['author'], 'Alex Isa');
  assert.equal(fm['category'], 'Business');
  assert.ok(fm['video'] === undefined, 'the article has a video; none was made for it');
  assert.ok(fm['updatedAt'] !== undefined && String(fm['updatedAt']) === String(fm['publishedAt']), 'the page has no updatedAt, or it differs from publishedAt on the day it is first published');
  for (const generated of ['blog-manifest.generated.ts', 'blog-index.generated.ts']) {
    const src = readFileSync(join(ROOT, 'src', 'app', 'lib', generated), 'utf8');
    assert.ok(src.includes(`"slug": "${SLUG}"`), `src/app/lib/${generated} does not list the page (npm run build:blog)`);
  }
  const xml = read('sitemap.xml');
  const entry = new RegExp(`<url>\\s*<loc>${SITE}/blog/${SLUG}</loc>([\\s\\S]*?)</url>`).exec(xml);
  assert.ok(entry, 'the page is not in sitemap.xml');
  assert.equal(entry[1].match(/<lastmod>([^<]*)<\/lastmod>/)?.[1], String(fm['updatedAt']), 'lastmod of the page is not its updatedAt');
  const list = /<loc>https:\/\/typelessity\.com\/blog<\/loc>\s*<lastmod>([^<]*)<\/lastmod>/.exec(xml)?.[1];
  assert.ok(list !== undefined && list >= String(fm['updatedAt']), `the list /blog is dated ${list}, before the page it gained (${String(fm['updatedAt'])})`);
  assert.ok(read('blog/index.html').includes(`href="/blog/${SLUG}"`), '/blog does not link the page');
  // the first sentence of the description is the first sentence of the bold answer
  const first = (s: string) => s.split(/(?<=\.)\s/)[0];
  assert.equal(first(text(body.match(/<p><strong>([\s\S]*?)<\/strong><\/p>/)?.[1] ?? '')), first(DESCRIPTION), 'the bold answer does not open with the first sentence of the description');
  const lede = text(html.match(/class="blog-post__lede"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
  assert.equal(lede, DESCRIPTION, 'the lede under the title is not the description');
});

// the forms of «we set it up for you» (e2e/no-setup-for-you-copy.spec.ts, N1) and the deadline N4: this page names the road «Start from your website» and does not describe it
const N1: readonly RegExp[] = [
  /\bsets?(?: it| the config| your config| your site’s config)? up\b[^.<>]{0,40}\b(?:with|for) you\b/i,
  /\bwe set up (?:the |your )?(?:site’s )?config\b/i,
  /\bWebappski sets (?:it )?up\b/i,
  /\bwith us\b[^.<>]{0,12}\bfor free\b/i,
  /\b(?:we|us|our team)\b[^.<>]{0,60}\bfor free\b|\bfor free\b[^.<>]{0,60}\b(?:we|us|our team)\b/i,
  /rather not do it yourself/i,
];
test('G7 the words: none of the dictionary, no «we set it up for you», no «same working day», bold only in the answer and in the «Updated» line', () => {
  assert.deepEqual(countClaims(html, PAGE), {}, 'a word of the dictionary of claims (K1–K16) is on the page');
  const all = text(body);
  for (const re of N1) assert.doesNotMatch(all, re, 'the page promises to set the site up with or for the owner (N1)');
  assert.doesNotMatch(all, /same working day/i, 'the page promises «same working day» (N4)');
  const src = readFileSync(join(BLOG_DIR, `${SLUG}.mdx`), 'utf8');
  const content = matter(src).content;
  assert.equal((content.match(/\*\*/g) ?? []).length, 2, 'bold in the source: the only form is the «Updated» line (two marks)');
  assert.equal((content.match(/<strong>/g) ?? []).length, 1, 'bold in the source: the only tag is the answer paragraph');
  assert.equal((content.match(/<(b|em|i)>/g) ?? []).length, 0, 'a bold or italic tag in the source');
  assert.match(content, /^\s*<strong>A chat on your website/, 'the article does not open with the bold answer');
  assert.match(content, /^> \*\*Updated 2026-12-16 — what changed:\*\*/m, 'the «Updated» note of the day is missing');
});
