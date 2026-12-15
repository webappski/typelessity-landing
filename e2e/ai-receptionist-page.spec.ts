import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ANY_VENDOR } from './comparison-pairs';
import { countClaims } from './claims-dictionary';
import { unmarkName } from './name-mark';

// TYL-AI-RECEPTIONIST (Q1214-2, 2026-12-15): the buyer guide /blog/ai-receptionist-or-ai-booking-assistant, as a reader and a crawler receive it, read from the built bytes
// (`npm run build` first). Three guards (the card is class `текст`: a table of guards, a mutant per guard class):
//   G1 the page is built, listed in the sitemap once, and the claims dictionary counts nothing on it and on the /blog list that prints its title and description;
//   G2 the words «AI receptionist» stay red wherever a clause says that Typelessity IS one (K9 is not loosened for the product, only for the category the guide explains);
//   G3 the guide names no other vendor (it says so), links to the pages it points at, and is linked from the hub and from the article of the four kinds (not an orphan).
//   LANDING_DIST      another copy of dist/typelessity-landing/browser (the mutation run);
// What this spec does not hold: whether the sentences about Typelessity are still true (they were read against llms.txt, /faq, /gdpr and the code of the product on 14–15 December 2026,
// pending-review/2026-12-14/ty-ai-receptionist/notes.md §2); whether a search engine keeps this page and `which-booking-widget-for-your-website-2026` as two pages (notes §5).

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');

const SLUG = 'ai-receptionist-or-ai-booking-assistant';
const PATH = `/blog/${SLUG}`;
const PAGE = `blog/${SLUG}/index.html`;
const TITLE = 'AI receptionist or AI booking assistant?';
const DESCRIPTION_FIRST = 'An AI receptionist takes your phone calls; an AI booking assistant takes bookings in a chat on your website.';
/** the pages that must link to the guide, so that it is no orphan: the hub (the comparison of nine tools) and the article that sorts the four kinds of booking tools */
const LINKED_FROM = ['best-ai-booking-widgets-2026', 'which-booking-widget-for-your-website-2026'];
/** vendor names the guide must not carry, on top of ANY_VENDOR: the three phone products of the brief (their facts expired on 4 December) and two more of the phone kind */
const PHONE_VENDORS = /\bBooksy\b|\bFresha\b|\bVagaro\b|Mindbody|\bZeeg\b|Aptabook|\bNewo\b/i;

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

let html = '';
let body = '';
before(() => {
  html = read(PAGE);
  body = html.match(/class="blog-post__body"[^>]*>([\s\S]*?<\/markdown>)/)?.[1] ?? '';
  assert.ok(body.length > 0, 'the page has no article body');
});

test('G1 the page is built and in the sitemap once; the claims dictionary counts nothing on it or on the /blog list that prints its title and description', () => {
  const sitemap = read('sitemap.xml');
  assert.equal(sitemap.split(`typelessity.com${PATH}</loc>`).length - 1, 1, 'the page is not in sitemap.xml exactly once');
  assert.deepEqual(countClaims(html, PAGE), {}, 'the dictionary counts a word on the built page (K9 «AI receptionist» is left uncounted there only where no clause names our product)');
  const list = read('blog/index.html');
  assert.ok(text(list).includes(TITLE) && text(list).includes(DESCRIPTION_FIRST), 'the /blog list does not print the title and the description of the guide');
  assert.deepEqual(countClaims(list, 'blog/index.html'), {}, 'the dictionary counts a word on the /blog list, which prints the title and the description of the guide');
});

test('G2 K9 stays red where a clause says that Typelessity is an AI receptionist: on the page, on the /blog list and on a page that links to the title', () => {
  const claims = [
    'Typelessity is an AI receptionist for your website.',
    'Our assistant works like an AI receptionist.',
    'An AI receptionist? Typelessity answers calls too.',
  ];
  for (const claim of claims) {
    assert.ok((countClaims(`<p>${claim}</p>`, PAGE)['K9'] ?? 0) > 0, `K9 does not catch on the page: «${claim}»`);
    assert.ok((countClaims(`<p>${claim}</p>`, 'blog/index.html')['K9'] ?? 0) > 0, `K9 does not catch on the /blog list: «${claim}»`);
  }
  // the exact title and the first sentence of the description are legal (they are the page's own words, printed on /blog and as the link text of the pages that link to it) —
  // but only as words that stand alone: a claim that is built on them is still counted
  const built = [
    `Typelessity is an ${TITLE}`,
    `Typelessity: ${DESCRIPTION_FIRST}`,
    `Typelessity is ${DESCRIPTION_FIRST.replace(/^An /, 'an ')}`,
  ];
  for (const claim of built) assert.ok((countClaims(`<p>${claim}</p>`, 'blog/index.html')['K9'] ?? 0) > 0, `K9 lets a claim built on the title or the description through: «${claim}»`);
  for (const legal of [`<h3>${TITLE}</h3>`, `<p>${DESCRIPTION_FIRST}</p>`, `<a href="${PATH}">${TITLE}</a>`]) {
    assert.deepEqual(countClaims(legal, 'blog/index.html'), {}, `K9 counts the page's own words: ${legal}`);
  }
});

test('G3 the guide names no other vendor, every internal link of it resolves, and the hub and the article of the four kinds link to it', () => {
  const words = text(body);
  assert.ok(/This guide names no other vendor/.test(words), 'the guide no longer says that it names no other vendor: re-read §3 of the notes');
  assert.ok(!ANY_VENDOR.test(words) && !PHONE_VENDORS.test(words), `the guide names a vendor: ${(words.match(new RegExp(`${ANY_VENDOR.source}|${PHONE_VENDORS.source}`, 'i')) ?? [])[0]}`);
  const internal = [...new Set([...body.matchAll(/<a\b[^>]*href="(\/[^"#]*)"/g)].map((m) => m[1]))];
  assert.ok(internal.length >= 6, `the guide links to ${internal.length} internal pages; a check that finds no link proves nothing`);
  for (const href of internal) {
    const rel = `${href.replace(/^\//, '').replace(/\/$/, '')}/index.html`;
    assert.ok(existsSync(join(DIST, rel)), `the guide links to ${href}, which is not in the build`);
  }
  for (const slug of LINKED_FROM) {
    const other = read(`blog/${slug}/index.html`);
    assert.ok(new RegExp(`<a\\b[^>]*href="${PATH}"`).test(other), `/blog/${slug} does not link to the guide: it is an orphan of that page`);
  }
});
