import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// TYL-E1-TITLE (2026-11-25, S51 / G-TY1): the page Search Console shows for the query «most recommended booking widget for embedding»
// is /blog/best-ai-booking-widgets-2026 (12 impressions, position 4.4, 0 clicks: its <title>, H1 and first paragraph had no «embed»).
// This guard reads the built bytes (`npm run build` first; LANDING_DIST points it at another copy of dist/typelessity-landing/browser).
// Expected texts are literals written here, not the data the build was made from. It holds three things: the three elements of the card say
// «embed» and «booking widget»; the claim is dated and listed (the year in the title, the nine tools and Typelessity in the first paragraph, no unqualified
// «the best» / «the most recommended» there); the structure of the article is the one written in E1(д).
// A11 (2026-11-26): the article was replaced by the nine-tool comparison (strategist's text, resynced at 13:07 after the freeze: EN 14 H2 / 1 H3 / 4 tables in the .mdx). The title, E1(а), (б) and the
// first-paragraph rules did not change; the list of names in E1(в), the llms-full.txt line of E1(г) and the counts of E1(д) did.

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const SLUG = 'best-ai-booking-widgets-2026';
const URL_PATH = `https://typelessity.com/blog/${SLUG}`;
const TITLE = 'Best AI booking widgets to embed in 2026'; // without the « — Typelessity» suffix
const SUFFIX = ' — Typelessity';
// The nine tools of the A11 comparison and Typelessity. Jotform AI Agents and SimplyBook.me stand in it without data, and the first paragraph still names them.
const VENDORS = ['Famulor', 'SiteSpeakAI', 'anny', 'Jotform AI Agents', 'SimplyBook.me', 'Housecall Pro', 'meetergo', 'Acuity Scheduling', 'Velaro', 'Typelessity'];

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const read = (rel: string): string => {
  const p = join(DIST, rel);
  if (!existsSync(p)) throw new Error(`${p} missing — run \`npm run build\` before this check.`);
  return readFileSync(p, 'utf8');
};
const meta = (html: string, key: string) =>
  decode(html.match(new RegExp(`<meta[^>]*property="${key}"[^>]*content="([^"]*)"`))?.[1] ?? html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*property="${key}"`))?.[1] ?? '');

let html = '';
let llms = '';
let llmsFull = '';
before(() => {
  html = read(`blog/${SLUG}/index.html`);
  llms = read('llms.txt');
  llmsFull = read('llms-full.txt');
});

const titleTag = () => decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
const h1 = () => text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '');
/** the first element of the article body: the paragraph the card means by «the first paragraph» (the lede above it is the meta description, not touched here) */
const firstParagraph = () => {
  const body = html.match(/class="blog-post__body"[\s\S]*?<\/markdown>/)?.[0] ?? '';
  return text(body.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
};

test('E1(а) the <title> says «embed» and «booking widgets», keeps the year, and stays within 60 characters', () => {
  const tag = titleTag();
  assert.equal(tag, `${TITLE}${SUFFIX}`);
  assert.match(tag, /embed/i);
  assert.match(tag, /booking widgets/i);
  assert.match(tag, /2026/, 'the superlative «Best» stands with a date');
  assert.ok(tag.length <= 60, `<title> is ${tag.length} characters`);
});

test('E1(б) the H1, og:title, twitter:title and the JSON-LD headline say the same words as the title', () => {
  assert.equal(html.match(/<h1\b/g)?.length, 1, 'one H1');
  assert.equal(h1(), TITLE);
  assert.equal(meta(html, 'og:title'), TITLE);
  const twitter = decode(html.match(/<meta[^>]*name="twitter:title"[^>]*content="([^"]*)"/)?.[1] ?? '');
  assert.equal(twitter, TITLE);
  const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as Record<string, unknown>);
  const flat = blocks.flatMap((b) => (Array.isArray(b['@graph']) ? (b['@graph'] as Record<string, unknown>[]) : [b]));
  const post = flat.find((n) => n['@type'] === 'BlogPosting' || n['@type'] === 'Article');
  assert.ok(post, 'the article carries a BlogPosting in its JSON-LD');
  assert.equal(post!['headline'], TITLE);
});

test('E1(в) the first paragraph of the body says «embed» and «booking widget», lists the nine tools and Typelessity and makes no unqualified «best» claim', () => {
  const p = firstParagraph();
  assert.match(p, /\bembed\b/i);
  assert.match(p, /booking widget/i);
  for (const v of VENDORS) assert.ok(p.includes(v), `the first paragraph lost ${v}`);
  assert.doesNotMatch(p, /\b(the best|the most recommended|number one|#1)\b/i, 'a superlative only with its list and date: not in this paragraph');
  assert.ok(p.split(/\s+/).length <= 130, `the first paragraph is ${p.split(/\s+/).length} words`);
});

test('E1(г) the title is the same words wherever the article is named: footer link, llms.txt and llms-full.txt', () => {
  const footer = html.match(/<footer[^>]*class="vc-footer"[\s\S]*?<\/footer>/)?.[0] ?? '';
  const link = decode(footer.match(/<a\b[^>]*\shref="\/blog\/best-ai-booking-widgets-2026"[^>]*>([^<]*)<\/a>/)?.[1] ?? '').trim();
  assert.equal(link, TITLE, 'footer link');
  const lines = llms.split('\n').filter((l) => l.includes(URL_PATH));
  assert.ok(lines.length >= 1, 'llms.txt points at the article');
  for (const l of lines) assert.ok(l.includes(`[${TITLE}]`), `llms.txt names the article by another title: ${l.slice(0, 120)}`);
  const full = llmsFull.split('\n').filter((l) => l.startsWith('- ') && l.includes('Famulor') && l.includes('SimplyBook.me') && l.includes('compared'));
  assert.ok(full.length >= 1, 'llms-full.txt lists the comparison');
  const texts = [...llmsFull.matchAll(/\[([^\]]*)\]\(https:\/\/typelessity\.com\/blog\/best-ai-booking-widgets-2026\)/g)].map((m) => m[1]);
  assert.ok(texts.length >= 2, 'llms-full.txt links the article from its prose too');
  assert.deepEqual([...new Set(texts)], [TITLE], 'every link to the article in llms-full.txt carries the title');
  for (const l of full) assert.ok(l.startsWith(`- ${TITLE} — `), `llms-full.txt names the article by another title: ${l.slice(0, 120)}`);
});

// E1(д) counts the built page: the text of the article plus the shell the page adds around it. The shell is read from the component and from the previous build,
// not guessed: `blog-post.component.ts` draws one H2 («blog-cta-title», the block «Try it free») and the footer of the site (`footer.component.html`) three H2
// («vc-footer-h»), no H3 and no table. Check: the old text had 13 H2 / 5 H3 / 1 table and the build of it printed 17 / 5 / 1 = 13 + 4 / 5 + 0 / 1 + 0.
// The new text (A11 resync of 26.11, `marked` 17 as the site renders it, the list of changes included; the same counter gave 14 / 0 / 3 on the first A11 text of dbfc219 and 13 / 5 / 1 on the
// five-tool text) has 14 H2 / 1 H3 / 4 tables (the H3 is «How many booking requests does a plan cover?», the fourth table is its credits table), so the page has
// 14 + 4 = 18 H2, 1 + 0 = 1 H3, 4 + 0 = 4 tables. Derived, not counted on a build: red-before / green-after of this test is phase 2.
test('E1(д) the page keeps the structure of the A11 text: 14 H2 of the text + 4 of the shell = 18 H2, one H3, four tables', () => {
  assert.equal(html.match(/<h2\b/g)?.length, 18);
  assert.equal(html.match(/<h3\b/g)?.length, 1);
  assert.equal(html.match(/<table\b/g)?.length, 4);
});
