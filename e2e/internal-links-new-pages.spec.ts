import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { INSTALL } from '../src/app/pages/install/install.content';
import { unmarkName } from './name-mark';

// TYL-LINKS-TO-NEW-PAGES (Q1215-6, VIS-5, 2026-12-15): the three new pages — the free-widget article, the how-to article and the embed section of /install —
// are linked from the places a reader and a crawler already use, and the two manifests name them. Read from the built bytes (`npm run build` first).
// Guards G1–G4 of the card (pending-review/2026-12-15/Q1215-6/card.md §4). Every guard has a mutant (mutants.sh of the card): one change, this spec red.
//   LANDING_DIST      another copy of dist/typelessity-landing/browser (the mutation run; llms.txt, llms-full.txt and sitemap.xml are read from it too);
//   LANDING_BLOG_DIR  another copy of src/assets/content/blog.
// The words of the manifest lines come from the code of the other side (the front matter of the articles, INSTALL.embed), not from literals here.
// What this spec does not hold: that a search engine or an AI engine follows these links (a paid measurement, the plan of the AEO checks it on 2026-02-15); a link counts as
// incoming when the built <main> of a page has the exact href — the sitewide header and footer are not counted, the /blog list is left out (it lists every article).

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = process.env['LANDING_BLOG_DIR'] ?? join(ROOT, 'src', 'assets', 'content', 'blog');
const SITE = 'https://typelessity.com';

const HUB = '/blog/best-ai-booking-widgets-2026';
const FREE = { slug: 'free-booking-widget-for-your-website', href: '/blog/free-booking-widget-for-your-website' };
const HOWTO = { slug: 'how-to-take-appointment-bookings-with-ai', href: '/blog/how-to-take-appointment-bookings-with-ai' };
const EMBED = '/install#embed';
const EMBED_SHORT_ANCHOR = 'the embed section of the install page';
/** the four pages this card edits */
const EDITED = [HUB, FREE.href, HOWTO.href, '/pricing'];

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(unmarkName(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = (body: string, path: string) => new RegExp(`${escRe(SITE)}${escRe(path)}(?![\\w/-])`).test(body);

function readDist(rel: string): string {
  const p = join(DIST, rel);
  assert.ok(existsSync(p), `${p} missing — it is not in the build (run \`npm run build\` after the files are written)`);
  return readFileSync(p, 'utf8');
}
function front(slug: string): { title: string; description: string } {
  const p = join(BLOG_DIR, `${slug}.mdx`);
  assert.ok(existsSync(p), `${p} missing`);
  const d = matter(readFileSync(p, 'utf8')).data;
  return { title: String(d['title']), description: String(d['description']) };
}

/** path → built html, for every prerendered page */
const pages: Record<string, string> = {};
const mainOf = (html: string) => (html.match(/<main\b[\s\S]*?<\/main>/g) ?? []).join('');
const mainHrefs = (html: string) => [...mainOf(html).matchAll(/href="([^"]+)"/g)].map((m) => decode(m[1]));
const isArticle = (p: string) => p.startsWith('/blog/');

before(() => {
  assert.ok(existsSync(DIST), `${DIST} missing — run \`npm run build\` first`);
  for (const f of readdirSync(DIST, { recursive: true }) as string[]) {
    if (!f.endsWith('index.html')) continue;
    const dir = f.slice(0, -'index.html'.length).replace(/\/$/, '');
    pages['/' + dir] = readFileSync(join(DIST, f), 'utf8');
  }
});

/** the pages whose built <main> has the exact href; the page itself, the /blog list and the Polish section are left out */
function incoming(target: string): string[] {
  const own = target.split('#')[0];
  return Object.keys(pages).filter((p) => p !== own && p !== '/blog' && !p.startsWith('/pl') && mainHrefs(pages[p]).includes(target)).sort();
}

test('G1 each of the three new pages has at least two incoming links from inside the site: the articles one from a page of the product and one from an article, the embed section from two articles', () => {
  assert.ok(Object.keys(pages).length >= 40, `the build holds ${Object.keys(pages).length} pages: the counter reads too little`);
  assert.ok(incoming('/pricing').length >= 3, 'the control (/pricing, which many pages link) has fewer than three incoming links: the counter reads nothing');
  for (const t of [FREE.href, HOWTO.href]) {
    const from = incoming(t);
    assert.ok(from.length >= 2, `${t}: ${from.length} incoming links (${from.join(', ') || 'none'}), at least 2 needed`);
    assert.ok(from.some((p) => !isArticle(p)), `${t}: no incoming link from a page of the product (${from.join(', ')})`);
    assert.ok(from.some(isArticle), `${t}: no incoming link from an article (${from.join(', ')})`);
  }
  const fromEmbed = incoming(EMBED).filter(isArticle);
  assert.ok(fromEmbed.length >= 2, `${EMBED}: ${fromEmbed.length} incoming links from articles (${fromEmbed.join(', ') || 'none'}), at least 2 needed`);
});

test('G2 the manifests name the three addresses: llms.txt in «Pages» (the embed line right under the Install line, the two articles after the Acuity pair), llms-full.txt at the end of «Install» and «Pricing», the sitemap lists them', () => {
  const free = front(FREE.slug);
  const howto = front(HOWTO.slug);
  const short = readDist('llms.txt');
  const full = readDist('llms-full.txt');
  const lines = short.split('\n');
  const from = lines.indexOf('## Pages');
  assert.ok(from > -1, 'llms.txt has no «## Pages» section');
  const rest = lines.slice(from + 1);
  const pageLines = rest.slice(0, rest.findIndex((l) => l.startsWith('## ')) > -1 ? rest.findIndex((l) => l.startsWith('## ')) : rest.length);

  const embedLine = `- [${INSTALL.embed.h2}](${SITE}${EMBED}) — ${INSTALL.embed.lead}`;
  const freeLine = `- [${free.title}](${SITE}${FREE.href}) — ${free.description}`;
  const howtoLine = `- [${howto.title}](${SITE}${HOWTO.href}) — ${howto.description}`;
  for (const l of [embedLine, freeLine, howtoLine]) assert.equal(pageLines.filter((x) => x === l).length, 1, `llms.txt «Pages» has not exactly once the line «${l.slice(0, 90)}…»`);
  const install = pageLines.findIndex((l) => l.startsWith('- [') && names(l, '/install'));
  assert.ok(install > -1, 'llms.txt «Pages» has no Install line');
  assert.equal(pageLines[install + 1], embedLine, 'the embed line does not stand right under the first line that names /install (the Install line): L10 reads the first such line');
  const acuity = pageLines.findIndex((l) => l.includes(`${SITE}/blog/typelessity-vs-acuity-scheduling`));
  assert.ok(acuity > -1, 'llms.txt «Pages» has no line of the Acuity pair');
  for (const l of [freeLine, howtoLine]) assert.ok(pageLines.indexOf(l) > acuity, `the line of «${l.slice(3, 40)}…» does not stand after the Acuity pair`);

  for (const a of [`${SITE}${FREE.href}`, `${SITE}${HOWTO.href}`, `${SITE}${EMBED}`]) {
    assert.equal(short.split(a).length - 1, 1, `llms.txt names ${a} ${short.split(a).length - 1} times, not once`);
    assert.equal(full.split(a).length - 1, 1, `llms-full.txt names ${a} ${full.split(a).length - 1} times, not once (the «Blog» list is held at six + the pairs by L9)`);
  }
  const section = (name: string) => {
    const at = full.split('\n').findIndex((l) => l.startsWith(`## ${name} — `));
    assert.ok(at > -1, `llms-full.txt has no «## ${name} — …» section`);
    return full.split('\n').slice(at + 1).join('\n').split('\n---')[0];
  };
  const installSection = section('Install');
  assert.ok(installSection.includes(`Embed section: ${INSTALL.embed.h2} — ${SITE}${EMBED}`), 'llms-full.txt «Install» does not name the embed section with its question and address');
  assert.ok(installSection.includes(`Step by step in the portal: ${howto.title} — ${SITE}${HOWTO.href}`), 'llms-full.txt «Install» does not name the how-to article');
  assert.ok(section('Pricing').includes(`Free plan, its limits and what it does not do: ${free.title} — ${SITE}${FREE.href}`), 'llms-full.txt «Pricing» does not name the free-widget article');

  const locs = [...readDist('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const a of [`${SITE}${FREE.href}`, `${SITE}${HOWTO.href}`, `${SITE}/install`]) assert.ok(locs.includes(a), `sitemap.xml does not list ${a}`);
});

test('G3 every internal link of the four edited pages resolves into a built page, and an anchor into an id of it', () => {
  const broken: string[] = [];
  for (const page of EDITED) {
    assert.ok(pages[page], `${page} is not in the build`);
    for (const href of mainHrefs(pages[page]).filter((h) => h.startsWith('/') && !h.startsWith('//'))) {
      const [path, hash] = href.split('#');
      const q = path.split('?')[0].replace(/\/$/, '') || '/';
      if (!pages[q] && !existsSync(join(DIST, q))) { broken.push(`${page} → ${href}: no such page`); continue; }
      if (hash && !(pages[q] ?? '').includes(`id="${hash}"`)) broken.push(`${page} → ${href}: no id="${hash}" on ${q}`);
    }
  }
  assert.deepEqual(broken, [], 'links of the edited pages that lead nowhere');
});

test('G4 the words: the link text is the title of the article, the question of the section or its short name, one link per target on a page, and the sentence around a link is its own', () => {
  const free = front(FREE.slug);
  const howto = front(HOWTO.slug);
  const allowed: Record<string, string[]> = {
    [FREE.href]: [free.title],
    [HOWTO.href]: [howto.title],
    [EMBED]: [INSTALL.embed.h2, EMBED_SHORT_ANCHOR],
  };
  const grams = (s: string) => {
    const w = s.toLowerCase().match(/[a-z0-9’'-]+/g) ?? [];
    const out = new Set<string>();
    for (let i = 0; i + 6 <= w.length; i++) out.add(w.slice(i, i + 6).join(' '));
    return out;
  };
  const hosts: { page: string; sentence: string }[] = [];
  for (const page of EDITED) {
    const html = mainOf(pages[page] ?? '');
    const anchors = [...html.matchAll(/<a\b[^>]*\shref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ href: decode(m[1]), label: text(m[2]).replace(/\s*→$/, '') }));
    for (const [target, ok] of Object.entries(allowed)) {
      const mine = anchors.filter((a) => a.href === target);
      assert.ok(mine.length <= 1, `${page} links ${target} ${mine.length} times`);
      for (const a of mine) {
        assert.ok(ok.includes(a.label), `${page} → ${target}: the link says «${a.label}», not «${ok.join('» or «')}»`);
        assert.ok(a.label.split(' ').length <= 10, `${page} → ${target}: the link text has more than ten words`);
      }
    }
    // the sentence around each link to a new target: every anchor of the paragraph becomes a token, the sentence that holds a token of a new target is the host
    for (const p of html.match(/<p\b[\s\S]*?<\/p>/g) ?? []) {
      let n = 0;
      const marked = p.replace(/<a\b[^>]*\shref="([^"]+)"[^>]*>[\s\S]*?<\/a>/g, (_, h) => (Object.keys(allowed).includes(decode(h)) ? ` §NEW${n++}§ ` : ' §OLD§ '));
      if (n === 0) continue;
      for (const s of text(marked).split(/(?<=[.?!:])\s+(?=[A-Z§])/)) if (s.includes('§NEW')) hosts.push({ page, sentence: s.replace(/§[A-Z0-9]+§/g, ' ').replace(/\s+/g, ' ').trim() });
    }
  }
  const unique = [...new Map(hosts.map((h) => [`${h.page}\u0000${h.sentence}`, h])).values()].filter((h) => h.sentence.split(' ').length >= 6);
  const others = [free.description, howto.description, INSTALL.embed.lead];
  for (let i = 0; i < unique.length; i++) {
    const a = grams(unique[i].sentence);
    for (const o of others) for (const g of grams(o)) assert.ok(!a.has(g), `the sentence around a link on ${unique[i].page} shares six words («${g}») with a description or the lead of the embed section`);
    for (let j = i + 1; j < unique.length; j++) for (const g of grams(unique[j].sentence)) assert.ok(!a.has(g), `two sentences around links share six words («${g}»): ${unique[i].page} and ${unique[j].page}`);
  }
});
