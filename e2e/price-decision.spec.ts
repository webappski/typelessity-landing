import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DECIDED_AT, DECIDED_TIERS, RETIRED_PAIRS, RETIRED_PRICES, TAX_LABEL_EN } from './price-decision-2026-11-25';

// TY-PRICE-CUT (founder 2026-11-25): Starter €149, Pro €369, Enterprise «€1,099» (no «from»: founder 2026-11-25 ≈14:05), Free Pilot €0. This guard holds the DECISION against
// every surface a visitor or an AI crawler receives: the prerendered pages, their JSON-LD and the llms files in dist/. The three numbers are typed
// in e2e/price-decision-2026-11-25.ts, not read from home.content.ts — a spec that reads the site's own code agrees with a stale site.
// The seam to the product (its price list) is e2e/pricing-faq-facts.spec.ts; this one is the decision → this repository.
//
// Run `npm run build` first. LANDING_DIST points at another copy of dist (the mutation run, one old price put back on one surface).

const DIST = process.env['LANDING_DIST'] ?? join(process.cwd(), 'dist', 'typelessity-landing', 'browser');

function read(rel: string): string {
  const file = join(DIST, rel);
  assert.ok(existsSync(file), `${file} missing — run \`npm run build\` before this check`);
  return readFileSync(file, 'utf8');
}
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.html$/.test(name) || /^llms.*\.txt$/.test(name)) out.push(full);
  }
  return out;
}
const decode = (s: string) =>
  s.replace(/&#38;|&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#8209;/g, '-').replace(/&euro;/g, '€');
/** the text a visitor reads: scripts, styles and tags out */
const visible = (html: string) =>
  decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
/** a plain-text file reads the same way after the whitespace is folded */
const flat = (txt: string) => txt.replace(/\s+/g, ' ');
const surface = (rel: string) => (rel.endsWith('.txt') ? flat(read(rel)) : visible(read(rel)));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PAID = DECIDED_TIERS.filter((t) => t.price > 0);
/** «Starter €149», «Pro (€369/mo)», «Enterprise: €1,099» — the name, a few separators, the price as the card or the sentence shows it */
const named = (t: { name: string; shown: string }) => new RegExp(`(?<![\\w])${esc(t.name)}[^\\w€]{0,6}${esc(t.shown)}(?![\\d])`);

// the pages and files that print the three paid tiers with their names
const NAMED_SURFACES = [
  'pricing/index.html', 'index.html', 'faq/index.html', 'for-ai-agents/index.html', 'install/index.html', 'llms.txt', 'llms-full.txt',
  'blog/best-ai-booking-widgets-2026/index.html', 'blog/best-ai-booking-beauty-salons-2026/index.html', 'blog/best-ai-booking-transfer-services-2026/index.html',
];

test('every surface that prints the paid tiers prints the decided price next to each name', () => {
  const bad: string[] = [];
  for (const rel of NAMED_SURFACES) {
    const text = surface(rel);
    for (const t of PAID) if (!named(t).test(text)) bad.push(`${rel}: no «${t.name} … ${t.shown}»`);
  }
  assert.deepEqual(bad, []);
});

test('the Enterprise price carries no «from» on any built page or llms file, and its markup names no price range (founder 2026-11-25: «FROM 1099 не нужно - просто 1099»)', () => {
  const bad: string[] = [];
  for (const file of walk(DIST)) {
    const rel = file.slice(DIST.length + 1);
    const raw = readFileSync(file, 'utf8');
    const text = rel.endsWith('.html') ? visible(raw) : flat(raw);
    for (const m of text.matchAll(/\bfrom\s*€\s?1,?099/gi)) bad.push(`${rel}: ${text.slice(Math.max(0, (m.index ?? 0) - 25), (m.index ?? 0) + 25)}`);
    if (/"minPrice"/.test(raw)) bad.push(`${rel}: the JSON-LD carries minPrice — no tier is a range`);
  }
  assert.deepEqual(bad, []);
});

test('the article about pricing and the blog index carry the three numbers; the pilot stays free', () => {
  const bad: string[] = [];
  for (const rel of ['blog/pricing-ai-products/index.html', 'blog/index.html']) {
    const text = surface(rel);
    for (const t of PAID) if (!text.includes(t.shown)) bad.push(`${rel}: no ${t.shown}`);
  }
  for (const rel of ['pricing/index.html', 'faq/index.html', 'llms.txt']) {
    const text = surface(rel);
    if (!/Free Pilot[^\w€]{0,6}€0(?![\d])/.test(text)) bad.push(`${rel}: Free Pilot €0 is not there`);
    // every mention, not the first: «Free Pilot €9» next to a correct «Free Pilot €0» is a wrong price on the page
    for (const m of text.matchAll(/Free Pilot[^\w€]{0,6}€\s?(\d+(?:,\d{3})*(?:\.\d+)?)/g)) if (m[1] !== '0') bad.push(`${rel}: Free Pilot €${m[1]}, the pilot is €0`);
  }
  assert.deepEqual(bad, []);
});

test('the pricing page headline and the home plaque say «from» the Starter price, and the form offers the three plans at the decided price', () => {
  const pricing = surface('pricing/index.html');
  assert.match(pricing, /then from €149(?![\d])/, '/pricing headline does not say «then from €149»');
  assert.match(surface('index.html'), /Then from €149 a month/, 'the home plaque does not say «Then from €149 a month»');
  for (const rel of ['pricing/index.html', 'install/index.html']) {
    const html = read(rel);
    for (const [plan, shown] of [['Starter', '€149'], ['Pro', '€369'], ['Enterprise', '€1,099']] as const) {
      assert.ok(new RegExp(`${plan} \\(${esc(shown)}/mo\\)`).test(decode(html)), `${rel}: the contact form option for ${plan} does not read «${plan} (${shown}/mo)»`);
    }
  }
});

test('no retired price (Starter €39, Pro €149, Enterprise €399) is left on any built page or llms file, except as dated history', () => {
  const retired = RETIRED_PRICES.join('|');
  const euro = new RegExp(`€\\s?(?:${retired})(?!\\d|[.,]\\d)`, 'g');
  // the Polish form too (the hub, test-design F9): the number, then «€»; the no-break space of Intl pl-PL reaches the page as `&nbsp;`
  const euroAfter = new RegExp(`(?<![\\d.,])(?:${retired})(?:\\s|&nbsp;)?€`, 'g');
  const word = new RegExp(`(?<![\\d.,])(?:${retired})\\s?(?:EUR|euro)\\b`, 'gi');
  const ld = new RegExp(`"price"\\s*:\\s*"?(?:${retired})"?\\s*[,}]`, 'g');
  const bad: string[] = [];
  for (const file of walk(DIST)) {
    const rel = file.slice(DIST.length + 1);
    const raw = readFileSync(file, 'utf8');
    // dated history stays: a block «Updated 2026-… — what changed» says what the price was
    const withoutHistory = rel.endsWith('.html') ? raw.replace(/<blockquote\b[^>]*>(?:(?!<\/blockquote>)[\s\S])*?Updated 20\d\d-\d\d-\d\d[\s\S]*?<\/blockquote>/gi, ' ') : raw;
    const text = rel.endsWith('.html') ? visible(withoutHistory) : flat(raw);
    for (const m of text.matchAll(euro)) bad.push(`${rel}: ${text.slice(Math.max(0, (m.index ?? 0) - 25), (m.index ?? 0) + 25)}`);
    for (const m of text.matchAll(euroAfter)) bad.push(`${rel}: ${text.slice(Math.max(0, (m.index ?? 0) - 25), (m.index ?? 0) + 25)}`);
    // «Pro €149» is the old list; «Starter €149» is the decided price — the pair, not the bare amount
    for (const [name, amount] of RETIRED_PAIRS) for (const m of text.matchAll(new RegExp(`(?<![\\w])${name}[^\\w€]{0,6}(?:from )?€\\s?${amount}(?![\\d,.])`, 'g'))) bad.push(`${rel}: ${m[0]}`);
    for (const [name, amount] of RETIRED_PAIRS) for (const m of text.matchAll(new RegExp(`(?<![\\w])${name}[^\\w€]{0,6}${amount}(?![\\d,.])(?:\\s|&nbsp;)?€`, 'g'))) bad.push(`${rel}: ${m[0]}`);
    for (const m of text.matchAll(word)) bad.push(`${rel}: ${m[0]}`);
    if (rel.endsWith('.html')) for (const m of withoutHistory.matchAll(ld)) bad.push(`${rel}: JSON-LD ${m[0]}`);
  }
  assert.deepEqual(bad, []);
});

// B2 (founder 2026-11-26, variant A, «без пометки, как на webappski»): no tax label next to our prices on the English surfaces — the text a visitor reads, the JSON-LD and the llms files.
// The Polish pages say «netto»: the hub (pl-section 1h) and the Polish articles (src/app/lib/price-labels.spec.ts, which also holds the English articles to «no label beside our price»). The three articles in NAMED_SURFACES quote other vendors' price pages, so they are not read here.
// The same pattern reads the sources in src/app/discovery/llms-pricing.spec.ts.
test('the English pages and files that print our prices carry no tax label (no VAT, net, netto), in the text or in the JSON-LD', () => {
  const bad: string[] = [];
  for (const rel of NAMED_SURFACES.filter((r) => !r.startsWith('blog/'))) {
    const raw = read(rel);
    const ld = [...raw.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(' ');
    const text = rel.endsWith('.html') ? `${visible(raw)} ${ld}` : flat(raw);
    assert.ok(text.length > 500, `${rel}: the surface read is empty`);
    for (const m of text.matchAll(new RegExp(TAX_LABEL_EN.source, 'gi'))) bad.push(`${rel}: ${text.slice(Math.max(0, (m.index ?? 0) - 25), (m.index ?? 0) + 25)}`);
  }
  assert.deepEqual(bad, []);
});

test('the JSON-LD offers of the three pages carry the decided numbers as plain digits', () => {
  type Obj = Record<string, unknown>;
  const offersOf = (node: unknown, out: Obj[] = []): Obj[] => {
    if (Array.isArray(node)) node.forEach((n) => offersOf(n, out));
    else if (node && typeof node === 'object') {
      const o = node as Obj;
      if (Array.isArray(o['offers'])) out.push(...(o['offers'] as Obj[]));
      Object.values(o).forEach((v) => offersOf(v, out));
    }
    return out;
  };
  for (const rel of ['index.html', 'pricing/index.html', 'for-ai-agents/index.html']) {
    const html = read(rel);
    const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!) as unknown);
    const seen = new Map<string, string>();
    for (const b of blocks) for (const o of offersOf(b)) seen.set(String(o['name']), String(o['price']));
    assert.deepEqual(
      DECIDED_TIERS.map((t) => [t.name, seen.get(t.name)]),
      DECIDED_TIERS.map((t) => [t.name, String(t.price)]),
      `${rel}: the offers of the markup are not the decided prices, as digits`,
    );
  }
});

test('the date under the tiers on /pricing is not older than the decision', () => {
  const m = /Page last updated (\d{4}-\d{2}-\d{2})/.exec(surface('pricing/index.html'));
  assert.ok(m, '/pricing has no «Page last updated» line');
  assert.ok(m![1]! >= DECIDED_AT, `/pricing says it was last updated ${m![1]}, the price decision is dated ${DECIDED_AT}`);
});
