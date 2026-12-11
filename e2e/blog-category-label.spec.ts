import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';

// TYL-AEO-LABEL (QUEUE Q1205-3, founder 05.12: the plain words instead of «AEO» on every site): the English section label of the blog. The article
// `designing-for-ai-agents` stood under the section «AEO»; the label a reader sees on /blog and above the article is «ChatGPT, Claude and Gemini» (TYL-PLAIN-WORDS, founder 10.12: no «AEO» and no «AI visibility»; the Polish map names it «ChatGPT, Claude i Gemini»). Read from the source files and from the built bytes (`npm run build` first). LANDING_DIST, LANDING_BLOG_DIR, LANDING_BLOG_LIST and
// LANDING_PL_MAP point the mutation run at copies; each defect put back must turn this file red.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = process.env['LANDING_BLOG_DIR'] ?? join(ROOT, 'src', 'assets', 'content', 'blog');
const LIST_TS = process.env['LANDING_BLOG_LIST'] ?? join(ROOT, 'src', 'app', 'pages', 'blog', 'blog-list.component.ts');
const PL_MAP = process.env['LANDING_PL_MAP'] ?? join(ROOT, 'src', 'app', 'i18n', 'translations.pl.ts');

const SLUG = 'designing-for-ai-agents';
const LABEL = 'ChatGPT, Claude and Gemini';
const OLD_WORD = /\bAEO\b|AI[ -]visibility/i;

const read = (p: string): string => {
  if (!existsSync(p)) throw new Error(`${p} missing — run \`npm run build\` before this check.`);
  return readFileSync(p, 'utf8');
};
const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (s: string) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** The category of each English article, from the frontmatter of the files (the Polish ones live in pl/ and are not read here). */
const categories = (): Map<string, string> =>
  new Map(
    readdirSync(BLOG_DIR)
      .filter((f) => f.endsWith('.mdx'))
      .map((f) => [f.replace(/\.mdx$/, ''), String(matter(readFileSync(join(BLOG_DIR, f), 'utf8')).data['category'])] as const),
  );

test('the source: the article stands under «ChatGPT, Claude and Gemini» and no English article names a section «AEO»', () => {
  const cats = categories();
  assert.equal(cats.get(SLUG), LABEL, `${SLUG}.mdx: category`);
  const offenders = [...cats].filter(([, c]) => OLD_WORD.test(c)).map(([s, c]) => `${s}: «${c}»`);
  assert.deepEqual(offenders, [], 'a section label that is the jargon word');
});

test('/blog: the heading of the section is «ChatGPT, Claude and Gemini», and neither a heading nor a tag chip says «AEO» (upper or lower case)', () => {
  const html = read(join(BROWSER, 'blog', 'index.html'));
  const headings = [...html.matchAll(/<h2\b[^>]*class="[^"]*blog-archive__title[^"]*"[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => strip(m[1]!));
  assert.ok(headings.length >= 3, `the headings of the sections were not found: ${JSON.stringify(headings)}`);
  assert.ok(headings.includes(LABEL), `no section «${LABEL}» on /blog: ${JSON.stringify(headings)}`);
  assert.deepEqual(headings.filter((h) => OLD_WORD.test(h)), [], 'a section heading that is the jargon word');
  // the chips: the source writes a tag in lower case and the CSS (blog-list.component.scss, `&__meta`) prints it in capitals, so the word is looked for without regard to case
  const chips = [...html.matchAll(/<span\b[^>]*class="[^"]*blog-row__tag[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => strip(m[1]!));
  assert.ok(chips.length >= 2, `the tag chips of the rows were not found: ${JSON.stringify(chips)}`);
  assert.deepEqual(chips.filter((c) => OLD_WORD.test(c)), [], 'a tag chip that is the jargon word');
});

test('the article page: the label above the title and the articleSection of the JSON-LD are «ChatGPT, Claude and Gemini»', () => {
  const html = read(join(BROWSER, 'blog', SLUG, 'index.html'));
  const label = /<span\b[^>]*class="[^"]*blog-post__cat[^"]*"[^>]*>([\s\S]*?)<\/span>/.exec(html);
  assert.ok(label, 'the label of the section is not on the article page');
  assert.equal(strip(label[1]!), LABEL);
  const sections = [...html.matchAll(/"articleSection"\s*:\s*"([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(sections, [LABEL], 'the articleSection of the JSON-LD');
});

test('the order of the sections on /blog and the Polish map name every category the English articles carry, and none «AEO»', () => {
  const cats = new Set(categories().values());
  const order = /const order = \[([^\]]*)\]/.exec(read(LIST_TS))?.[1];
  assert.ok(order, 'the list `order` of blog-list.component.ts was not found');
  const ordered = [...order.matchAll(/'([^']+)'/g)].map((m) => m[1]!);
  const pl = read(PL_MAP);
  const plKeys = new Set([...pl.matchAll(/"cat\.([^"]+)"\s*:/g)].map((m) => m[1]!));
  for (const c of cats) {
    assert.ok(ordered.includes(c), `the order of the sections does not name «${c}» (it would drop to the end)`);
    assert.ok(plKeys.has(c), `the Polish map has no name for the section «${c}»`);
  }
  assert.deepEqual(ordered.filter((c) => OLD_WORD.test(c)), [], 'the order still names the jargon section');
  assert.deepEqual([...plKeys].filter((c) => OLD_WORD.test(c)), [], 'the Polish map still names the jargon section');
  // the Polish name of the section, and no Polish jargon in any name of the map (the Polish word for «visibility in AI» is as opaque as the English one)
  assert.equal(new RegExp(`"cat\\.${LABEL}"\\s*:\\s*"([^"]*)"`).exec(pl)?.[1], 'ChatGPT, Claude i\u00a0Gemini', 'the Polish name of the section: the one-letter word «i» keeps «Gemini» with it (U+00A0, as «i\u00a0ochrona» in the map)');
  const plNames = [...pl.matchAll(/"cat\.[^"]+"\s*:\s*"([^"]*)"/g)].map((m) => m[1]!);
  assert.deepEqual(plNames.filter((n) => OLD_WORD.test(n) || /widoczno[śs][ćc] w AI/i.test(n)), [], 'a Polish section name that is the jargon');
});
