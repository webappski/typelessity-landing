import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { EN_PAIRS, PL_PAIRS } from './comparison-pairs';

// TYL-EN-HUB-LINKS (Q1208-1, 2026-12-08): the «Conclusion» of the English hub best-ai-booking-widgets-2026 links every English comparison pair
// by its title and the article about the comparison video by its title, as the «Podsumowanie» of the Polish hub links the Polish pairs.
// Read from the built bytes, the bytes curl receives (`npm run build` first); LANDING_DIST points it at another copy of
// dist/typelessity-landing/browser (the mutation run removes one link from a copy; it must go red). The expected slugs and titles come from
// e2e/comparison-pairs.ts (EN_PAIRS, PL_PAIRS) and from the frontmatter of the video article, not from literals.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = join(ROOT, 'src', 'assets', 'content', 'blog');
const HUB = 'best-ai-booking-widgets-2026';
const VIDEO = 'which-booking-widget-for-your-website-2026';
const VIDEO_TITLE: string = matter(readFileSync(join(BLOG_DIR, `${VIDEO}.mdx`), 'utf8')).data['title'];

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

const read = (rel: string): string => {
  const p = join(BROWSER, rel);
  if (!existsSync(p)) throw new Error(`${p} missing — run \`npm run build\` before this check.`);
  return readFileSync(p, 'utf8');
};

interface Link { readonly href: string; readonly text: string }

/** The links of the section of the article body that starts at `<h2>heading</h2>` and ends at the next <h2>; null when the body has no such section. */
function sectionLinks(html: string, heading: string): Link[] | null {
  const body = html.indexOf('blog-post__body');
  if (body < 0) return null;
  const start = html.slice(body).search(new RegExp(`<h2[^>]*>${heading}</h2>`));
  if (start < 0) return null;
  const from = body + start;
  const next = html.indexOf('<h2', from + 3);
  const section = html.slice(from, next < 0 ? undefined : next);
  return [...section.matchAll(/<a\b[^>]*?\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({
    href: m[1],
    text: decode(m[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(),
  }));
}

/** What is wrong with the links of a section: each expected href is there with its expected text, and no other link to a pair (`pairPrefix`) is. Empty when right. */
function conclusionLinkProblems(links: readonly Link[] | null, expected: readonly Link[], pairPrefix: string): string[] {
  if (links === null) return ['no section'];
  const problems: string[] = [];
  for (const e of expected) {
    const found = links.filter((l) => l.href === e.href);
    if (found.length === 0) problems.push(`no link to ${e.href}`);
    else if (!found.some((l) => l.text === e.text)) problems.push(`the link to ${e.href} reads «${found[0].text}», not «${e.text}»`);
  }
  const wanted = new Set(expected.map((e) => e.href));
  for (const l of links) if (l.href.includes(pairPrefix) && !wanted.has(l.href)) problems.push(`unexpected pair link ${l.href}`);
  return problems;
}

const EXPECTED_EN: readonly Link[] = [
  ...EN_PAIRS.map((p) => ({ href: `/blog/${p.slug}`, text: p.title! })),
  { href: `/blog/${VIDEO}`, text: VIDEO_TITLE },
];

test('T1: the Conclusion of the English hub links each English pair and the video article by their titles, and each target is built', () => {
  const links = sectionLinks(read(`blog/${HUB}/index.html`), 'Conclusion');
  const problems = conclusionLinkProblems(links, EXPECTED_EN, '/blog/typelessity-vs-');
  const pairs = EN_PAIRS.filter((p) => links?.some((l) => l.href === `/blog/${p.slug}`)).length;
  const video = links?.filter((l) => l.href === `/blog/${VIDEO}`).length ?? 0;
  assert.deepEqual(problems, [], `${pairs} of ${EN_PAIRS.length} pairs and ${video} links to the video article in the Conclusion of /blog/${HUB}: ${problems.join('; ')}`);
  for (const e of EXPECTED_EN) assert.ok(existsSync(join(BROWSER, e.href.slice(1), 'index.html')), `${e.href} is linked but not built`);
});

test('T2: the whole English hub meets the live criterion: as many distinct pair hrefs as English pairs, at least one link to the video article', () => {
  const html = read(`blog/${HUB}/index.html`);
  const pairs = new Set(html.match(/href="[^"]*\/blog\/typelessity-vs-[a-z-]*"/g) ?? []);
  const video = (html.match(new RegExp(`href="[^"]*/blog/${VIDEO}"`, 'g')) ?? []).length;
  assert.equal(pairs.size, EN_PAIRS.length, `${pairs.size} of ${EN_PAIRS.length} distinct pair hrefs on /blog/${HUB}`);
  assert.ok(video >= 1, `${video} links to the video article on /blog/${HUB}`);
});

test('T3 (control): the Podsumowanie of the Polish hub links each Polish pair, so the section reader reads a real section', () => {
  const links = sectionLinks(read(`pl/blog/${HUB}/index.html`), 'Podsumowanie');
  assert.ok(links !== null, `no Podsumowanie section in /pl/blog/${HUB}`);
  const hrefs = [...new Set(links.map((l) => l.href).filter((h) => h.includes('/pl/blog/typelessity-vs-')))].sort();
  assert.deepEqual(hrefs, PL_PAIRS.map((p) => `https://typelessity.com/pl/blog/${p.slug}`).sort());
});

test('T4 (self-check): conclusionLinkProblems is red on each defect and green on the right section', () => {
  const page = (links: readonly Link[], heading = 'Conclusion') =>
    `<div class="blog-post__body"><h2>${heading}</h2><p>${links.map((l) => `<a href="${l.href}">${l.text}</a>`).join(', ')}</p>` +
    '<h2>What changed in this article</h2><p><a href="/blog/typelessity-vs-later">a later section</a></p></div>';
  const problemsOf = (html: string, expected: readonly Link[] = EXPECTED_EN) =>
    conclusionLinkProblems(sectionLinks(html, 'Conclusion'), expected, '/blog/typelessity-vs-');
  assert.deepEqual(problemsOf(page(EXPECTED_EN)), [], 'the right section (the pair link of the next section is not read)');
  assert.notDeepEqual(problemsOf(page(EXPECTED_EN.slice(1))), [], 'one link missing');
  assert.notDeepEqual(problemsOf(page(EXPECTED_EN.map((l, i) => (i === 0 ? { ...l, text: 'Read more' } : l)))), [], 'a link text that is not the title');
  assert.notDeepEqual(problemsOf(page(EXPECTED_EN), [...EXPECTED_EN, { href: '/blog/typelessity-vs-eighth', text: 'Eighth or Typelessity?' }]), [], 'an eighth pair without a link');
  assert.notDeepEqual(problemsOf(page(EXPECTED_EN.map((l, i) => (i === 0 ? { ...l, href: `/pl${l.href}` } : l)))), [], 'a Polish href instead of the English one');
  assert.deepEqual(problemsOf(page(EXPECTED_EN, 'Summary')), ['no section'], 'no Conclusion section');
});
