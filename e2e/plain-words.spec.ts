import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';

// TYL-PLAIN-WORDS (founder 10.12: «никто не понимает, что такое ИИ-видимость и что такое АЕО» — the plain words are «ChatGPT, Claude and Gemini name your firm»).
// The class: the jargon words «AEO», «AI visibility» / «AI-visibility» (English) and «widoczność w AI» (Polish) are printed nowhere a reader looks — not in the text
// of a built page, not in its title or its meta, not in a public/*.txt file, not in the title, description, category or body of an article. LEGAL: a URL (the
// application page of Webappski is …/free-aeo-pilot), the `tags:` line of an article's front matter (read by no one), a comment, a file name. The button of the home
// strip is the one place still waiting for the word of the founder (the name of the pilot, chosen by the Webappski window): `PENDING_BUTTON` lists it, so the wait
// is a line of this file and not a silent gap — delete the constant with the button's words (QUEUE TYL-PLAIN-WORDS, item 3).
// LANDING_DIST, LANDING_BLOG_DIR and LANDING_PUBLIC point the mutation run at copies; each defect put back must turn this file red.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = process.env['LANDING_BLOG_DIR'] ?? join(ROOT, 'src', 'assets', 'content', 'blog');
const PUBLIC_DIR = process.env['LANDING_PUBLIC'] ?? join(ROOT, 'public');

/** The words, as classes: English and Polish. U+00A0 and a hyphen count as the space between the two words. */
const JARGON: readonly { readonly id: string; readonly re: RegExp }[] = [
  { id: 'AEO', re: /\bAEO\b/i },
  { id: 'AI visibility', re: /\bAI[\s -]+visibility\b/i },
  { id: 'widoczność w AI', re: /widoczno[śs][ćc][\s ]+w[\s ]+AI\b/i },
];

/** The words left in the text of the page after what is legal is cut out: a URL. */
const jargonIn = (text: string): string[] => {
  const cut = text.replace(/https?:\/\/[^\s)"'<>\]]+/gi, ' ');
  return JARGON.filter((j) => j.re.test(cut)).map((j) => j.id);
};

/** The one place that waits for the founder: the home strip's button (the pilot has no new name yet). Cut out of the home page ONLY, as this exact string. */
const PENDING_BUTTON = 'Apply for a free AI-visibility pilot';

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/** What a reader and a crawler read of a page: the text without scripts, styles, comments and tags, plus the title and the content of the meta tags that carry words. */
const readableOf = (html: string): string => {
  const meta = [...html.matchAll(/<meta\b[^>]*\b(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"[^>]*>/gi)]
    .map((m) => /\bcontent="([^"]*)"/i.exec(m[0])?.[1] ?? '');
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '';
  const body = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return decode([title, ...meta, body].join('\n')).replace(/[\s\u00a0]+/g, ' ');
};

const files = (dir: string, keep: (f: string) => boolean): string[] => {
  if (!existsSync(dir)) throw new Error(`${dir} missing — run \`npm run build\` before this check.`);
  return (readdirSync(dir, { recursive: true }) as string[]).filter(keep).map((f) => join(dir, f));
};

test('the built pages print none of the jargon words in their text, title or meta — English and Polish (the strip button waits for the founder)', () => {
  const pages = files(BROWSER, (f) => f.endsWith('index.html') || f === '404.html');
  assert.ok(pages.length >= 40, `too few built pages (${pages.length}) — is LANDING_DIST right?`);
  const offenders: string[] = [];
  for (const p of pages) {
    const isHome = p === join(BROWSER, 'index.html');
    const text = readableOf(readFileSync(p, 'utf8'));
    const hits = jargonIn(isHome ? text.split(PENDING_BUTTON).join(' ') : text);
    if (hits.length) offenders.push(`${p.replace(BROWSER, '')}: ${hits.join(', ')}`);
  }
  assert.deepEqual(offenders, [], 'a page prints a jargon word');
});

test('the public .txt files (llms.txt, llms-full.txt, …) print none of the jargon words', () => {
  const txt = files(PUBLIC_DIR, (f) => f.endsWith('.txt'));
  assert.ok(txt.length >= 2, `the llms files were not found in ${PUBLIC_DIR}`);
  const offenders = txt.map((f) => [f, jargonIn(readFileSync(f, 'utf8'))] as const).filter(([, h]) => h.length).map(([f, h]) => `${f.replace(PUBLIC_DIR, '')}: ${h.join(', ')}`);
  assert.deepEqual(offenders, [], 'a public text file prints a jargon word');
});

test('the article sources (English and Polish): title, description, category and body print none of the jargon words — the `tags:` line is legal', () => {
  const mdx = files(BLOG_DIR, (f) => f.endsWith('.mdx'));
  assert.ok(mdx.length >= 10, `too few articles (${mdx.length}) — is LANDING_BLOG_DIR right?`);
  const offenders: string[] = [];
  for (const f of mdx) {
    const { data, content } = matter(readFileSync(f, 'utf8'));
    const read = [data['title'], data['description'], data['category'], content.replace(/<!--[\s\S]*?-->/g, ' ')].map(String).join('\n');
    const hits = jargonIn(read);
    if (hits.length) offenders.push(`${f.replace(BLOG_DIR, '')}: ${hits.join(', ')}`);
  }
  assert.deepEqual(offenders, [], 'an article prints a jargon word');
});

test('the check itself: every class catches its mutants (English and Polish, any case, space, hyphen or U+00A0) and lets the legal forms through', () => {
  const caught: ReadonlyArray<readonly [string, string]> = [
    ['AEO', 'Our AEO service'], ['AEO', 'aeo'], ['AEO', 'The tag is AEO.'],
    ['AI visibility', 'Set up its AI visibility.'], ['AI visibility', 'AI-visibility pilot'], ['AI visibility', 'AI visibility'], ['AI visibility', 'ai   Visibility'],
    ['widoczność w AI', 'Widoczność w AI'], ['widoczność w AI', 'widocznosc w AI'], ['widoczność w AI', 'Widoczność w AI'],
  ];
  for (const [id, text] of caught) assert.ok(jargonIn(text).includes(id), `${id} not caught in «${text}»`);
  const legal = [
    'https://webappski.com/en/free-aeo-pilot?utm_source=typelessity.com', 'visibility of the booking button', 'AI agents', 'Widoczność w wyszukiwarce',
    'AI named Typelessity', 'ChatGPT, Claude and Gemini name your firm', 'ChatGPT, Claude i Gemini',
  ];
  for (const text of legal) assert.deepEqual(jargonIn(text), [], `a legal form is read as jargon: «${text}»`);
  // what a page shows: a script (JSON-LD keywords) and a comment are not read; a title and a meta description are
  const page = '<title>Plain</title><meta name="description" content="Set up its AI visibility"><!-- AEO --><script type="application/ld+json">{"keywords":"aeo"}</script><p>Text</p>';
  assert.deepEqual(jargonIn(readableOf(page)), ['AI visibility']);
  assert.deepEqual(jargonIn(readableOf('<title>Plain</title><!-- AEO --><script>aeo</script><p>Text</p>')), []);
});
