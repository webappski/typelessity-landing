import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import matter from 'gray-matter';
import { BASE_EN_SLUGS } from './comparison-pairs';
import { countClaims } from './claims-dictionary';
import { unmarkName } from './name-mark';
import { EMBED_SNIPPET } from '../src/app/core/integrations/embed-snippet';

// TYL-PAGE-FREE-WIDGET (Q1215-3, VIS-2, 2026-12-15): the page that answers «Is there a free booking widget for my website?» —
// /blog/free-booking-widget-for-your-website — as a reader and a crawler receive it, read from the built bytes (`npm run build` first).
// Guards G1–G6 of the card (pending-review/2026-12-15/TYL-PAGE-FREE-WIDGET/card.md §4). Every guard has a mutant (mutants.sh of the card): one change, this spec red.
//   LANDING_DIST      another copy of dist/typelessity-landing/browser (the mutation run);
//   LANDING_BLOG_DIR  another copy of src/assets/content/blog;
//   TY_PRODUCT_ROOT   the product clone (default ~/Projects/typelessity), the way e2e/pricing-faq-facts.spec.ts reads it.
// The numbers of the page are READ from the code of the product, not typed here: a missing source FAILS with a text, it never skips.
// What this spec does not hold: the words of the other services' price pages (read 15 December 2026, we quote none); the legal wording of
// «list a free plan» — the lawyer reads it at the round of the batch.

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = process.env['LANDING_BLOG_DIR'] ?? join(ROOT, 'src', 'assets', 'content', 'blog');
const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');
const SITE = 'https://typelessity.com';

const SLUG = 'free-booking-widget-for-your-website';
const TITLE = 'Is there a free booking widget for my website?';
const DESCRIPTION = 'Yes: the Typelessity Free Pilot is €0, no time limit, up to 50 booking requests a month and up to 20 new conversations in 24 hours, 1 site. Not a calendar.';
const SUFFIX = ' — Typelessity';
const PAGE = `blog/${SLUG}/index.html`;
/** the three price pages of the services whose free plans the page points at: the address and the name the link shows (the name is written only as the text of its link) */
const OTHERS: ReadonlyArray<readonly [name: string, href: string]> = [
  ['Setmore', 'https://www.setmore.com/pricing'],
  ['Picktime', 'https://www.picktime.com/pricing'],
  ['Calendly', 'https://calendly.com/pricing'],
];
const READ_DATE = '16 December 2026';
/** the one way into the portal from the text of the article (CRO F5, round 2026-12-16) */
const PORTAL_LINK = 'https://webappski.com/en/portal/login?start=typelessity&utm_source=typelessity.com&utm_medium=blog&utm_content=free-widget-inline';
/** the numbers the page may print as plain words: 0 of «€0», 1 site, the 20 conversations, the 24 hours, the 50 requests */
const ALLOWED_NUMBERS = new Set(['0', '1', '20', '24', '50']);

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(unmarkName(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function read(rel: string): string {
  const p = join(DIST, rel);
  assert.ok(existsSync(p), `${p} missing — the page is not in the build (run \`npm run build\` after the article is written)`);
  return readFileSync(p, 'utf8');
}
function product(rel: string): string {
  const p = join(PRODUCT_ROOT, rel);
  assert.ok(existsSync(p), `no source of the product: ${p}; set TY_PRODUCT_ROOT or clone the repository`);
  return readFileSync(p, 'utf8');
}
function num(src: string, re: RegExp, what: string): number {
  const m = re.exec(src);
  assert.ok(m, `the product no longer has the shape this guard reads: ${what}`);
  return Number(m[1]);
}

let html = '';
let body = '';
/** the body without links, code and pre: what a reader sees as plain words */
let plain = '';
before(() => {
  html = read(PAGE);
  body = html.match(/class="blog-post__body"[\s\S]*?<\/markdown>/)?.[0] ?? '';
  assert.ok(body.length > 0, 'the page has no article body');
  plain = body.replace(/<a\b[\s\S]*?<\/a>/g, ' ').replace(/<code\b[\s\S]*?<\/code>/g, ' ').replace(/<pre\b[\s\S]*?<\/pre>/g, ' ');
});

test('G1 the numbers of the answer are the numbers of the code of the product: requests a month, conversations in the window, the window, sites', (t) => {
  let head = 'unknown';
  try { head = execFileSync('/usr/bin/git', ['-C', PRODUCT_ROOT, 'log', '-1', '--format=%h'], { encoding: 'utf8' }).trim(); } catch { /* a clone without git history: the numbers below are still read from the files */ }
  t.diagnostic(`product at ${head} (${PRODUCT_ROOT})`);
  const tiers = product('packages/api/src/lib/developer-tiers.ts');
  const limiter = product('packages/api/src/lib/rate-limiter.ts');
  const month = num(tiers, /free:\s*\{\s*monthlyCallLimit:\s*(\d+)/, 'TIER_LIMITS.free.monthlyCallLimit');
  const sites = num(tiers, /free:\s*\{[^}]*maxDomains:\s*(\d+)/, 'TIER_LIMITS.free.maxDomains');
  const day = num(limiter, /FREE_ORG_OUR_KEY_DAY_LIMIT\s*=\s*(\d+)/, 'FREE_ORG_OUR_KEY_DAY_LIMIT');
  const hours = num(limiter, /KEYLESS_CONVERSATION_LIFETIME_MS\s*=\s*(\d+)\s*\*\s*ONE_HOUR_MS/, 'KEYLESS_CONVERSATION_LIFETIME_MS');
  const answer = text(body.match(/<p><strong>([\s\S]*?)<\/strong><\/p>/)?.[1] ?? '');
  assert.ok(answer.length > 0, 'the first block of the body is not the bold answer paragraph');
  assert.ok(answer.startsWith('Yes.'), `the answer does not start with «Yes.»: «${answer.slice(0, 40)}»`);
  assert.ok(answer.includes(`up to ${month} booking requests a month`), `the answer does not say «up to ${month} booking requests a month» (the code: ${month})`);
  assert.ok(answer.includes(`up to ${day} new conversations in ${hours} hours`), `the answer does not say «up to ${day} new conversations in ${hours} hours» (the code: ${day} in ${hours} h)`);
  assert.ok(new RegExp(`\\b${sites} site\\b`).test(answer), `the answer does not say «${sites} site» (the code: ${sites})`);
  assert.ok(DESCRIPTION.includes(`up to ${month} booking requests a month`) && new RegExp(`\\b${sites} site\\b`).test(DESCRIPTION), 'the description written in this spec has lost the limits of the code');
  const lede = text(html.match(/class="blog-post__lede"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
  assert.equal(lede, DESCRIPTION, 'the lede under the title is not the description');
  assert.ok(!/\b\d+ (bookings|requests|conversations) (a|per) (day|visitor|conversation)\b/i.test(plain), 'a limit that is not in the code is printed (a count per day, per visitor)');
});

test('G2 no number but 0, 1, 20, 24 and 50 in the plain words; no «4 per visitor»; no price', () => {
  const words = text(plain)
    .replace(/\b\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/g, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ');
  const found = [...new Set([...words.matchAll(/\d[\d,.]*/g)].map((m) => m[0].replace(/[,.]+$/, '')))];
  assert.deepEqual(found.filter((n) => !ALLOWED_NUMBERS.has(n)), [], 'a number that is not one of the limits of the code stands in the plain words');
  assert.doesNotMatch(words, /per visitor|each visitor|every visitor/i, 'a per-visitor norm is printed; the free tier has none (it exists only for the demo)');
  assert.doesNotMatch(words, /[$£]\s?\d|\d\s?(USD|EUR|PLN)\b/, 'a price of another service is printed');
});

test('G3 the other services: the name only as the text of the link to its price page, three links, dated, no number beside them', () => {
  const external = [...new Set([...body.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]))];
  assert.deepEqual(external.filter((u) => !u.startsWith(SITE) && decode(u) !== PORTAL_LINK).sort(), OTHERS.map((o) => o[1]).sort(), 'the external links of the page are not exactly the three price pages');
  for (const [name, href] of OTHERS) {
    const link = new RegExp(`<a\\b[^>]*href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>([\\s\\S]*?)</a>`).exec(body);
    assert.ok(link, `no link to ${href}`);
    assert.equal(text(link[1]), name, `the link to ${href} does not show «${name}»`);
    assert.ok(!new RegExp(name.replace(/([a-z])([A-Z])/g, '$1 ?$2'), 'i').test(text(plain)), `${name} is named in plain words, outside its link`);
  }
  assert.ok(text(body).includes(READ_DATE), `the date of reading «${READ_DATE}» is not printed beside the links`);
  assert.doesNotMatch(body, /simplybook|jotform|setmore\.co(?!m)|href="[^"]*(?:acuity|booksy|fresha)/i, 'a service whose pages were not used is linked or named');
});

test('G4 the code block is the code the portal hands out: two lines, the host of the product, no package, no «one line»', () => {
  const host = /WIDGET_SCRIPT_URL\s*=\s*'([^']+)'/.exec(product('packages/api/src/lib/embed-code.ts'))?.[1];
  assert.ok(host, 'the product no longer has the shape this guard reads: WIDGET_SCRIPT_URL in embed-code.ts');
  const pre = body.match(/<pre\b[\s\S]*?<\/pre>/)?.[0] ?? '';
  assert.ok(pre.length > 0, 'the page has no code block');
  const code = decode(pre.replace(/<[^>]+>/g, '')).trim();
  assert.equal(code, EMBED_SNIPPET, 'the code block is not the embed code of /install (src/app/core/integrations/embed-snippet.ts)');
  assert.ok(code.includes(`src="${host}"`), `the code block does not carry the host of the product: ${host}`);
  const words = text(body);
  assert.ok(/\btwo lines\b/i.test(plain), 'the page does not say «two lines»');
  assert.ok(/after your config is published/i.test(words), 'the page does not say that the code works after the config is published');
  assert.doesNotMatch(words, /\bone[- ]line\b|one line of code|\bnpm (i|install)\b|@typelessity\/widget|cdn\.typelessity\.com/i, 'a form of the install that does not exist is printed');
});

test('G5 the page is registered: the two lists, the files, the manifest, the sitemap with its date, the blog list', () => {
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
});

test('G6 the words: none of the dictionary, bold only in the answer and in the «Updated» line', () => {
  assert.deepEqual(countClaims(html, PAGE), {}, 'a word of the dictionary of claims (K1–K16) is on the page');
  const src = readFileSync(join(BLOG_DIR, `${SLUG}.mdx`), 'utf8');
  const content = matter(src).content;
  assert.equal((content.match(/\*\*/g) ?? []).length, 2, 'bold in the source: the only form is the «Updated» line (two marks)');
  assert.equal((content.match(/<strong>/g) ?? []).length, 1, 'bold in the source: the only tag is the answer paragraph');
  assert.equal((content.match(/<(b|em|i)>/g) ?? []).length, 0, 'a bold or italic tag in the source');
  assert.match(content, /^\s*<strong>Yes\./, 'the article does not open with the bold answer «Yes.»');
  assert.match(content, /^> \*\*Updated 2026-12-16 — what changed:\*\*/m, 'the «Updated» note of the day is missing');
});

test('G7 the limits lead to the portal: one link in the article, host, path, start and the article\'s own utm_content, in the section about the limits', () => {
  const links = [...body.matchAll(/<a\b[^>]*href="(https:\/\/webappski\.com[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(links.length, 1, 'the article does not carry exactly one link into the portal');
  const [, href, label] = links[0]!;
  assert.equal(decode(href!), PORTAL_LINK);
  assert.match(text(label!), /account/i, 'the link does not name the account');
  const limits = body.indexOf('What are the limits of the Free Pilot?');
  const next = body.indexOf('Which free booking tool fits my website?');
  assert.ok(limits >= 0 && next > limits, 'the two headings around the link are not where the guard reads them');
  assert.ok(links[0]!.index! > limits && links[0]!.index! < next, 'the link does not stand in the section about the limits');
});
