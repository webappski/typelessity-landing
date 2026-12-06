import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import matter from 'gray-matter';
import { countClaims, vendorQuote } from './claims-dictionary';
import { BOTH_PAIRS, PL_ARTICLE_COUNT, POLISH_ONLY_PAIRS } from './comparison-pairs';
import { WEB_DEVELOPERS_PL } from '../src/app/pages/for-web-developers/for-web-developers.content.pl';
import { DECIDED_TIERS, RETIRED_PAIRS } from './price-decision-2026-11-25';
import { distFilesystem, follow, loadRoutes, respond } from './vercel-effective';
import { EN } from '../src/app/i18n/translations.en';
import { PL } from '../src/app/i18n/translations.pl';

// TY-PL-SECTION C3b-2b: the Polish section as a crawler and a browser receive it. Reads the bytes of `npm run build` (run it first).
// Every scenario reads dist INSIDE its own test(): a spec that read it at load would give one load error instead of a red per scenario
// and erase the only red-before on a real claim (test-design §1). P2b and P8b (the footer and the language of the shell) are C4.
// pending-review/2026-11-25/TY-PL-SECTION/test-design.md — P1…P10, plus 1h (the prices of the hub against the file of the decision, not against the code of the site).

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = join(ROOT, 'dist', 'typelessity-landing', 'browser');
const SITE = 'https://typelessity.com';
const PL_DIR = join(ROOT, 'src/assets/content/blog/pl');
const EN_DIR = join(ROOT, 'src/assets/content/blog');

const isPl = (path: string) => path === '/pl' || path.startsWith('/pl/');
const slugsOf = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/\.mdx$/, '')).sort();
const plFile = (slug: string) => matter(readFileSync(join(PL_DIR, `${slug}.mdx`), 'utf8'));
const date = (v: unknown): string => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v));

function pages(): Array<{ path: string; html: string }> {
  if (!existsSync(join(BROWSER, 'index.html'))) throw new Error('dist/…/browser/index.html missing — run `npm run build` first');
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : e.name === 'index.html' ? [join(dir, e.name)] : []));
  return walk(BROWSER).map((f) => ({ path: '/' + relative(BROWSER, f).replace(/(^|\/)index\.html$/, ''), html: readFileSync(f, 'utf8') }));
}
const page = (path: string): string => {
  const f = join(BROWSER, path === '/' ? '' : path, 'index.html');
  if (!existsSync(f)) throw new Error(`${f} missing — the page ${path} is not in the build`);
  return readFileSync(f, 'utf8');
};
/** A price of the Polish form: the number (one digit group per space, if a group separator ever appears), a space or none, «€». Not preceded by a digit, «,» or «.». */
const PRICE_PL = /(?<![\d,.])(\d+(?: \d{3})*) ?€/g;
const plSlugs = () => {
  const s = slugsOf(PL_DIR);
  assert.ok(s.length >= 1, 'there is at least one Polish article on disk');
  return s;
};
const attr = (tag: string, name: string): string | undefined => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
const metas = (html: string, key: 'name' | 'property', value: string): string[] =>
  [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]).filter((t) => attr(t, key) === value).map((t) => attr(t, 'content') ?? '');
const hreflangs = (html: string) =>
  [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]).filter((t) => attr(t, 'rel') === 'alternate' && attr(t, 'hreflang') !== undefined).map((t) => ({ hreflang: attr(t, 'hreflang')!, href: attr(t, 'href')! }));
const canonical = (html: string): string[] => [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]).filter((t) => attr(t, 'rel') === 'canonical').map((t) => attr(t, 'href')!);
function ldNodes(html: string): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const v = JSON.parse(m[1]!) as unknown;
    const list = Array.isArray(v) ? v : Array.isArray((v as { '@graph'?: unknown })['@graph']) ? (v as { '@graph': unknown[] })['@graph'] : [v];
    out.push(...(list as Array<Record<string, unknown>>));
  }
  return out;
}
const sitemapLocs = () => [...readFileSync(join(BROWSER, 'sitemap.xml'), 'utf8').matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, b]) => ({ loc: /<loc>([^<]*)<\/loc>/.exec(b!)![1]!, lastmod: /<lastmod>([^<]*)<\/lastmod>/.exec(b!)?.[1] }));
const visible = (html: string): string =>
  html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n))).replace(/[  ]/g, ' ').replace(/\s+/g, ' ');
/** A Polish string of the dictionary the way `visible()` reads the page: the no-break spaces of the Polish text (T-11, 06.12) are read as spaces on both sides. */
const asRead = (value: string): string => value.replace(/[\u00a0\u202f]/g, ' ');
const main = (html: string): string => /<main\b[\s\S]*?<\/main>/.exec(html)?.[0] ?? '';
const noMarkdown = (html: string): string => html.replace(/<markdown\b[\s\S]*?<\/markdown>/g, ' ');

test('P1 routes and files: /pl and every Polish article are served, the folders of dist are the Polish slugs, the English twin of a Polish-only article is not', () => {
  const routes = loadRoutes();
  const fs = distFilesystem(BROWSER);
  const slugs = plSlugs();
  assert.equal(respond(routes, '/pl', fs).served, true, '/pl is a file of dist');
  for (const s of slugs) assert.equal(respond(routes, `/pl/blog/${s}`, fs).served, true, `/pl/blog/${s}`);
  const dir = join(BROWSER, 'pl/blog');
  assert.deepEqual(existsSync(dir) ? readdirSync(dir).sort() : [], slugs, 'the folders of dist/pl/blog are the Polish slugs');
  const enOnly = slugs.filter((s) => !slugsOf(EN_DIR).includes(s));
  for (const s of enOnly) assert.equal(existsSync(join(BROWSER, 'blog', s)), false, `dist/blog/${s} does not exist: a Polish-only article has no English page`);
  const a = respond(routes, '/pl/blog', fs);
  assert.deepEqual([a.status, a.location], [308, '/pl'], '/pl/blog → 308 /pl');
  assert.deepEqual([follow(routes, '/pl/', fs).path, follow(routes, '/pl/', fs).hops], ['/pl', 1], '/pl/ → /pl in one step');
  const f = follow(routes, '/pl/blog/', fs);
  assert.ok(f.path === '/pl' && f.hops <= 2, `/pl/blog/ ends on /pl within 2 steps (ended on ${f.path} after ${f.hops})`);
  const nf = respond(routes, '/zz-404-check', fs); // what an unknown address answers on this site: the same answer is expected for the addresses below
  for (const p of ['/pl/blog/nope-xyz', '/pl/pricing', ...enOnly.map((s) => `/blog/${s}`)]) {
    const x = respond(routes, p, fs);
    assert.deepEqual([x.status, x.served], [nf.status, nf.served], `${p} answers like an unknown address (404)`);
  }
});

test('P2a the language of the page: <html lang="pl"> on every Polish page, lang="en" on every other prerendered page', () => {
  const all = pages();
  const others = all.filter((p) => !isPl(p.path));
  assert.ok(others.length >= 22, `the control set of English pages is not empty (${others.length})`);
  const pl = all.filter((p) => isPl(p.path));
  assert.ok(pl.length >= 2, 'the hub and at least one article are in dist');
  for (const p of pl) assert.match(p.html, /<html[^>]*\blang="pl"/, `${p.path} lang="pl"`);
  for (const p of others) assert.match(p.html, /<html[^>]*\blang="en"/, `${p.path} lang="en"`);
});

test('P3 the head of a Polish page names the page and the language: og:locale, canonical, og:url, JSON-LD inLanguage, one robots, one brand in the title', () => {
  for (const s of plSlugs()) {
    const path = `/pl/blog/${s}`;
    const html = page(path);
    const url = `${SITE}${path}`;
    assert.deepEqual(metas(html, 'property', 'og:locale'), ['pl_PL'], `${path} og:locale`);
    assert.deepEqual(canonical(html), [url], `${path} canonical is itself`);
    assert.deepEqual(metas(html, 'property', 'og:url'), [url], `${path} og:url`);
    assert.deepEqual(metas(html, 'name', 'robots'), ['max-image-preview:large'], `${path} one robots`);
    const title = /<title>([^<]*)<\/title>/.exec(html)![1]!;
    assert.ok((title.match(/Typelessity/g) ?? []).length <= 1, `${path} the brand once in <title>: ${title}`);
    const article = ldNodes(html).find((n) => n['@type'] === 'Article');
    assert.ok(article, `${path} has an Article`);
    assert.equal(article['inLanguage'], 'pl', `${path} Article inLanguage`);
    const mep = article['mainEntityOfPage'];
    assert.equal(typeof mep === 'object' && mep ? (mep as { '@id'?: string })['@id'] : mep, url, `${path} mainEntityOfPage`);
    for (const img of [metas(html, 'property', 'og:image')[0], ([] as unknown[]).concat(article['image'])[0]]) {
      assert.match(String(img), /^https:\/\/typelessity\.com\//, `${path} image is a full URL`);
      assert.ok(existsSync(join(BROWSER, new URL(String(img)).pathname)), `${path} the file of the image is in dist: ${String(img)}`);
    }
  }
  const hub = page('/pl');
  assert.deepEqual(metas(hub, 'property', 'og:locale'), ['pl_PL']);
  const blog = ldNodes(hub).find((n) => n['@type'] === 'Blog');
  assert.ok(blog, '/pl has a Blog');
  assert.deepEqual([blog['@id'], blog['url'], blog['inLanguage']], [`${SITE}/pl#blog`, `${SITE}/pl`, 'pl']);
  for (const p of pages().filter((x) => !isPl(x.path) && x.path !== '/404')) assert.deepEqual(metas(p.html, 'property', 'og:locale'), ['en_US'], `${p.path} og:locale`);
  const en = ldNodes(page('/blog')).find((n) => n['@type'] === 'Blog');
  assert.deepEqual([en?.['@id'], en?.['inLanguage']], [`${SITE}/blog#blog`, 'en'], 'the English blog keeps its own @id');
});

test('P4 hreflang: a real pair names itself in both directions (en, pl, x-default = English), nothing else names any', () => {
  const enSlugs = slugsOf(EN_DIR);
  const both = plSlugs().filter((s) => enSlugs.includes(s));
  const pairs: Array<[string, string]> = [['/', '/pl'], ['/for-web-developers', '/pl/dla-tworcow-stron'], ...both.map((s): [string, string] => [`/blog/${s}`, `/pl/blog/${s}`])];
  const locs = sitemapLocs().map((e) => e.loc);
  for (const [en, pl] of pairs) {
    for (const p of [en, pl]) {
      const got = hreflangs(page(p));
      assert.deepEqual(got.map((x) => x.hreflang).sort(), ['en', 'pl', 'x-default'], `${p}: exactly en, pl, x-default`);
      const url = (v: string) => got.find((x) => x.hreflang === v)!.href;
      assert.deepEqual([url('en'), url('pl'), url('x-default')], [`${SITE}${en === '/' ? '' : en}`, `${SITE}${pl}`, `${SITE}${en === '/' ? '' : en}`], `${p}: full URLs, x-default is the English page`);
      for (const x of got) assert.ok(locs.includes(x.href), `${p}: ${x.href} is a <loc> of the sitemap`);
    }
  }
  const paired = new Set(pairs.flat());
  for (const p of pages()) if (!paired.has(p.path)) assert.deepEqual(hreflangs(p.html), [], `${p.path} names no pair`);
});

test('P5 sitemap: /pl and every Polish article are in it, with the date of their file; no /pl/, /pl/blog, /de, /ru', () => {
  const e = sitemapLocs();
  const find = (p: string) => e.find((x) => x.loc === `${SITE}${p}`);
  assert.ok(find('/pl'), '/pl is a <loc>');
  for (const s of plSlugs()) {
    const fm = plFile(s).data as { publishedAt: unknown; updatedAt?: unknown };
    assert.equal(find(`/pl/blog/${s}`)?.lastmod, date(fm.updatedAt ?? fm.publishedAt), `/pl/blog/${s} lastmod is the date of its own file`);
  }
  for (const bad of ['/pl/', '/pl/blog', '/de', '/ru']) assert.equal(find(bad), undefined, `${bad} is not a <loc>`);
});

test('P6 classes on the Polish pages: no claim of the dictionary, no Polish superlative, no AEO in the h1 (hub and articles); no retired price next to a tier (articles: the prices of the hub are 1h)', () => {
  const SUPERLATIVE = /najlepsz\w*|jedyn(?:y|a|e)\b|numer 1|#1|zgodn\w* z RODO|wszystkie dane\b.{0,20}\bw UE|skonfigurujemy|w kilka minut/i;
  const paths = ['/pl', '/pl/dla-tworcow-stron', ...plSlugs().map((s) => `/pl/blog/${s}`)];
  for (const path of paths) {
    const html = page(path);
    const text = visible(html);
    assert.deepEqual(countClaims(html, path), {}, `${path} raw HTML holds no claim of the dictionary`);
    assert.doesNotMatch(text, SUPERLATIVE, `${path} no Polish superlative or promise`);
    for (const h1 of html.matchAll(/<h1\b[\s\S]*?<\/h1>/g)) assert.doesNotMatch(visible(h1[0]), /\bAEO\b/, `${path}: AEO is not in an h1`);
    // the hub and the page for web developers print the prices themselves: the two checks below are of the articles
    if (path === '/pl' || path === '/pl/dla-tworcow-stron') continue;
    for (const [name, amount] of RETIRED_PAIRS) assert.doesNotMatch(text, new RegExp(`${name}\\W{0,12}€\\s?${amount}\\b|${name}\\W{0,12}${amount}\\s?€`), `${name} ${amount} is retired`);
    // both forms: the English «€149» and the Polish «149 €» (the form of the hub; a no-break space reaches the page as `&nbsp;`)
    for (const t of DECIDED_TIERS) assert.doesNotMatch(text, new RegExp(`Typelessity\\W{0,40}(?:€\\s?${t.price}\\b|${t.price}(?:\\s|&nbsp;)?€)`), `no «Typelessity … ${t.price} €» in an article: prices live on /pricing`);
  }
  // self-check (as claims-class-guard:446): the pattern catches its sample and lets the legal form through
  assert.match('To najlepszy widget', SUPERLATIVE);
  assert.doesNotMatch('Typelessity nie jest systemem rezerwacji', SUPERLATIVE);
});

// TYL phase 3 pass 3 (code-review CR-4, 26.11): the founder rule of 28.09 («any word about speed, latency or setup time of OUR product is in the class») is held on the English pages by the guard of claims-class-guard.spec.ts (SPEED_WORD) and,
// before the Polish section, nothing held it on the Polish pages: P6 caught «w kilka minut» only. This is the Polish reading of the same class, on the visible text of the hub and of the eight articles: the stems of the adjective in every case
// and degree (szybki, szybciej, szybszy), «błyskawiczny», «natychmiast…», «ekspresowy», «od ręki», «w czasie rzeczywistym». A white space is any run of the spellings a built page uses (the entity of a no-break space too: the Polish text sets one
// after a one-letter word, so «w&nbsp;czasie rzeczywistym» is the phrase). The only exemption is the exact words of another vendor between quotation marks (`vendorQuote`), none is needed on the pages today.
const SPEED_PL = /(?<![\p{L}\p{N}])(?:szybk\p{L}*|szybc\p{L}*|szybsz\p{L}*|błyskawicz\p{L}*|natychmiast\p{L}*|ekspresow\p{L}*|od\s+ręki|w\s+czasie\s+rzeczywistym)(?![\p{L}\p{N}])/iu;
/** The visible text of a built page with every spelling of a no-break space read as a space (the entities too), and the exact quotes of other vendors cut out. */
const plSpeedText = (html: string): string => visible(html.replace(/&nbsp;|&#160;|&#xa0;/gi, ' ').replace(/[  ]/g, ' ')).replace(/\s+/g, ' ');
const speedWordsPl = (text: string, quotes: readonly RegExp[] = []): string[] => {
  let rest = text.replace(/\s+/g, ' ');
  for (const q of quotes) rest = rest.replace(q, ' ');
  return [...rest.matchAll(new RegExp(SPEED_PL.source, 'giu'))].map((m) => `…${rest.slice(Math.max(0, m.index! - 40), m.index! + m[0].length + 40)}…`);
};

test('P6b no Polish speed word describes the product on the hub or in an article (the Polish reading of the founder rule of 28.09), in every case and degree and every spelling of the space', () => {
  const paths = ['/pl', '/pl/dla-tworcow-stron', ...plSlugs().map((s) => `/pl/blog/${s}`)];
  const read: string[] = [];
  const offenders: string[] = [];
  for (const path of paths) {
    const text = plSpeedText(page(path));
    read.push(path);
    for (const o of speedWordsPl(text)) offenders.push(`${path}: ${o}`);
  }
  // code-review F2 (27.11): a test that reads nothing is green on every text. The pages it claims to read are counted as the duration test of claims-class-guard.spec.ts counts them: the hub, and as many articles as the list of pairs says
  // (`PL_ARTICLE_COUNT`, from e2e/comparison-pairs.ts, not from the files on disk that `paths` is built from).
  assert.ok(read.includes('/pl'), 'the hub is read');
  assert.equal(read.filter((p) => p.startsWith('/pl/blog/')).length, PL_ARTICLE_COUNT, 'every Polish article is read');
  assert.deepEqual(offenders, [], 'a Polish speed word stands on a Polish page');
  // self-check: the pattern reads the forms of the class, in every spelling of the space, and lets the words that are no speed word through (a check of nothing proves nothing)
  for (const bad of ['Typelessity jest szybki.', 'To szybszy sposób.', 'Odpowiada szybciej niż formularz.', 'Szybką konfigurację dostajesz od razu.', 'Odpowiedź przychodzi natychmiast.', 'Natychmiastowa rezerwacja.', 'Błyskawiczna konfiguracja.', 'Konfiguracja od ręki.',
    'Powiadomienia w czasie rzeczywistym.', 'Powiadomienia w czasie rzeczywistym.', 'Powiadomienia w czasie rzeczywistym.', 'Ekspresowa instalacja.', 'szybkość odpowiedzi'])
    assert.ok(speedWordsPl(plSpeedText(`<main><p>${bad}</p></main>`)).length > 0, `not caught: ${bad}`);
  for (const bad of ['Powiadomienia w&nbsp;czasie rzeczywistym.', 'Konfiguracja od&nbsp;ręki.', 'Powiadomienia w&#160;czasie&#160;rzeczywistym.', 'Powiadomienia w&#xA0;czasie rzeczywistym.'])
    assert.ok(speedWordsPl(plSpeedText(`<main><p>${bad}</p></main>`)).length > 0, `not caught in the spelling of the built page: ${bad}`);
  for (const ok of ['Podajemy rzeczywiste liczby.', 'Wolne to nie jest przekleństwo.', 'Ręki nie podajemy.', 'Czasie rzeczywistym zajmuje się czas.', 'Cena rośnie w czasie, nie w rzeczywistości.', 'Odręczny podpis.'])
    assert.deepEqual(speedWordsPl(plSpeedText(`<main><p>${ok}</p></main>`)), [], `a word that is no speed word is caught: ${ok}`);
  // the exact words of another vendor between quotation marks are the only exemption; the same words with no marks, or with a claim of ours around them, stay
  const vendor = vendorQuote('natychmiastowe powiadomienia o rezerwacjach');
  assert.deepEqual(speedWordsPl('Producent opisuje „natychmiastowe powiadomienia o rezerwacjach” oraz inne zdarzenia.', [vendor]), [], 'the exact vendor quote is cut');
  assert.ok(speedWordsPl('Producent opisuje „natychmiastowe powiadomienia o rezerwacjach” i Typelessity działa szybko.', [vendor]).length > 0, 'a claim of ours after the quote');
  assert.ok(speedWordsPl('Producent opisuje natychmiastowe powiadomienia o rezerwacjach i działa w czasie rzeczywistym.', [vendor]).length > 0, 'the vendor words with no marks');
  assert.ok(speedWordsPl('Producent opisuje „natychmiastowe powiadomienia o rezerwacjach i inne”.', [vendor]).length > 0, 'a longer quote');
});

test('1h the prices on the hub are the four decided ones, in the Polish form («149 €», the euro after the number), and the three paid ones say «netto» (read from the file of the decision, not from the code of the site)', () => {
  // `Intl` pl-PL puts a no-break space between the number and «€»; the serializer writes it as `&nbsp;`
  const text = visible(page('/pl')).replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  // the number, then «€»; no group separator under 10 000 («1099 €»); the lookbehind refuses «1,099 €» and «€1,099 €» as a price of its own
  const prices = new Set([...text.matchAll(PRICE_PL)].map((m) => Number(m[1]!.replace(/ /g, ''))));
  assert.deepEqual([...prices].sort((a, b) => a - b), DECIDED_TIERS.map((t) => t.price).sort((a, b) => a - b), 'the euro prices of the hub = the decided ones, number first');
  // the English form is not on a Polish page («€1,099» reads as one euro and nine cents)
  assert.doesNotMatch(text, /€\s?\d/, 'the hub prints a price the English way («€149»)');
  // B2 (founder 26.11, variant A): «netto» after each of the three paid prices and nowhere else; the label class is the word only, never «bez VAT» or «brutto»
  for (const t of DECIDED_TIERS.filter((x) => x.price > 0)) assert.match(text, new RegExp(`(?<![\\w])${t.name} ${t.price} € netto\\b`), `${t.name}: «${t.price} € netto» is not on the hub`);
  // TY-FSR-PL-PRICE-ZL (founder 06.12): the złoty sums of the three paid tiers follow the euro prices, each with its own «netto» (test 1i): two «netto» per paid tier, none after Free Pilot
  assert.equal((text.match(/\bnetto\b/gi) ?? []).length, DECIDED_TIERS.filter((x) => x.price > 0).length * 2, '«netto» stands after the three paid prices in euro and after the three sums in złoty only (not after Free Pilot, not twice)');
  for (const [name, amount] of RETIRED_PAIRS) assert.doesNotMatch(text, new RegExp(`${name}\\W{0,12}${amount}\\b`), `${name} ${amount} is retired`);
  // self-check (as P6): the price pattern reads the Polish form, a group separator, and refuses the English one
  assert.deepEqual([...'Starter 149 € netto, Enterprise 1099 € netto'.matchAll(PRICE_PL)].map((m) => m[1]), ['149', '1099']);
  assert.deepEqual([...'Enterprise 1 099 € netto'.matchAll(PRICE_PL)].map((m) => m[1]!.replace(/ /g, '')), ['1099']);
  assert.deepEqual([...'Enterprise €1,099'.matchAll(PRICE_PL)], []);
  assert.match('Enterprise €1,099', /€\s?\d/);
});

// TY-FSR-PL-PRICE-ZL (founder 2026-12-06, «по 4.5, наверное. Посчитай, сколько это будет в польских злотых, округли, и вот оно и будет сумма»; then «мы не выставляем фактуры в евро для ПОЛЯКОВ потому что мы польская
// фирма — просто напиши для них сумму в польских злотых и ВСЕ»): the hub prints, next to the euro prices, the same three prices in złoty — the euro price × 4,5, rounded to a whole złoty, half up — and nothing else: no rate,
// no date, no «ok.», no word about the currency of the invoice (for a Pole it is the złoty, so «Faktury wystawiamy w euro» would be false). The rate and the sums are the DECISION typed here, not read back from the component:
// a change of the rate or of the rounding in the code is red, and so is a sum that stays old. All three sums stand exactly on a half (670,5 / 1660,5 / 4945,5), so the round-half-up is held by the numbers themselves.
const ZL_RATE = 4.5;
const zlOf = (euro: number): number => Math.round(euro * ZL_RATE);
/** A sum in złoty: the number (a group separator only above 9 999), a space, «zł» that is not the beginning of a longer word («złożyć», «złotych»); not preceded by a digit, «,» or «.», so the rate «4,50 zł» is not a sum. */
const ZL_SUM = /(?<![\d,.])(\d+(?: \d{3})*) zł(?!\p{L})/gu;

/** What the złoty line of the hub must say; `[]` = it does. `text` is visible text with every space plain (the whole page or the paragraph of the prices). */
function zlotyProblems(text: string): string[] {
  const paid = DECIDED_TIERS.filter((t) => t.price > 0);
  const out: string[] = [];
  const found = [...text.matchAll(ZL_SUM)].map((m) => Number(m[1]!.replace(/ /g, '')));
  const want = paid.map((t) => zlOf(t.price));
  if (found.join() !== want.join()) out.push(`the sums in złoty are [${found.join(', ')}], the decided ones are [${want.join(', ')}] (in the order of the tiers, nothing else with «zł»)`);
  for (const t of paid) if (!new RegExp(`(?<![\\w])${t.name} ${zlOf(t.price)} zł netto(?!\\p{L})`, 'u').test(text)) out.push(`${t.name}: «${t.name} ${zlOf(t.price)} zł netto» is not on the hub`);
  return out;
}
/** What the paragraph of the prices must NOT say: the sum is the price, not a conversion («ok.», a rate, a date), and the invoice of a Pole is not in euro (it is in złoty; the page says nothing about it). Read on the paragraph only: a Polish article listed below may say «faktury». */
function zlotySaysTooMuch(paragraph: string): string[] {
  const out: string[] = [];
  if (/\bok\.\s*\d/.test(paragraph)) out.push('a sum is written as an estimate («ok. N zł»); the founder wants the sum');
  if (/\bkurs/i.test(paragraph)) out.push('the paragraph names a rate («kurs»); the founder wants the sums only');
  if (/faktur/i.test(paragraph)) out.push('the paragraph says something about the invoice («faktur…»); the invoice of a Pole is in złoty and the page does not say it either way');
  if (/\d{1,2}[.\/]\d{1,2}[.\/]20\d\d|\b20\d\d-\d\d-\d\d\b/.test(paragraph)) out.push('the paragraph prints a date next to the sums (no date of a rate: the rate is fixed)');
  return out;
}

test('1i the hub prints the three paid prices in złoty (the euro price × 4,5, rounded half up), «netto» after each, nothing about a rate or an invoice, in the paragraph of the euro prices, and no page outside the Polish ones prints a sum in złoty', () => {
  const paid = DECIDED_TIERS.filter((t) => t.price > 0);
  assert.deepEqual(paid.map((t) => zlOf(t.price)), [671, 1661, 4946], 'the decision: 149, 369 and 1099 € × 4,5, each exactly on a half, rounded up');
  const html = page('/pl');
  const text = visible(html).replace(/&nbsp;/g, ' ');
  // «next to the euro price»: the sums are in the paragraph that holds the euro prices, not in a block of their own further down
  const paragraph = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, '').replace(/&nbsp;|[  ]/g, ' ')).find((p) => /Starter 149 € netto/.test(p));
  assert.ok(paragraph, 'the paragraph of the euro prices is on the hub');
  const problems = (pageText: string, para: string): string[] => [...zlotyProblems(pageText), ...zlotyProblems(para), ...zlotySaysTooMuch(para)];
  assert.deepEqual(problems(text, paragraph!), [], 'the złoty line stands in the paragraph of the euro prices, as the sums only');
  // the sums are for the Polish pages: no English page, and no other page that is not Polish, prints one
  const strangers = pages().filter((p) => !isPl(p.path) && [...visible(p.html).matchAll(ZL_SUM)].length > 0).map((p) => p.path);
  assert.deepEqual(strangers, [], 'a sum in złoty on a page that is not Polish');
  // self-check: the guard goes red on every way the line can be wrong, and on the real line it is green (a check of nothing proves nothing); a mutant is applied to the page and to its paragraph alike
  const mutants: Array<[string, (t: string) => string]> = [
    ['floor: 670 / 1660 / 4945', (t) => t.replace('Starter 671 zł', 'Starter 670 zł').replace('Pro 1661 zł', 'Pro 1660 zł').replace('Enterprise 4946 zł', 'Enterprise 4945 zł')],
    ['half to even: 670 and 1660 (4946 stays)', (t) => t.replace('Starter 671 zł', 'Starter 670 zł').replace('Pro 1661 zł', 'Pro 1660 zł')],
    ['the sums of the rate 4,40 instead of 4,50', (t) => t.replace('Starter 671 zł', 'Starter 656 zł').replace('Pro 1661 zł', 'Pro 1624 zł').replace('Enterprise 4946 zł', 'Enterprise 4836 zł')],
    ['no «netto» after the first sum', (t) => t.replace('Starter 671 zł netto', 'Starter 671 zł')],
    ['«brutto» instead of «netto» after the last sum', (t) => t.replace('Enterprise 4946 zł netto', 'Enterprise 4946 zł brutto')],
    ['«ok.» before the middle sum', (t) => t.replace('Pro 1661 zł', 'Pro ok. 1661 zł')],
    ['a rate is named', (t) => t.replace('W złotych:', 'Po kursie 4,50 zł za euro:')],
    ['a date is printed next to the sums', (t) => t.replace('W złotych:', 'W złotych (stan na 04.12.2026):')],
    ['the invoice in euro is announced', (t) => t.replace('W złotych:', 'Faktury wystawiamy w euro. W złotych:')],
    ['a sum in złoty after Free Pilot', (t) => t.replace('Free Pilot kosztuje 0 €', 'Free Pilot kosztuje 0 zł')],
    ['the sums are not on the page', (t) => t.replace(/W złotych: .*?netto\./, '')],
  ];
  for (const [name, mutate] of mutants) {
    const mutated = mutate(paragraph!);
    assert.notEqual(mutated, paragraph, `the mutant «${name}» changes nothing: its anchor is not in the paragraph`);
    assert.notDeepEqual(problems(mutate(text), mutated), [], `the mutant «${name}» stays green`);
  }
  // the pattern of a sum reads the forms of the class and refuses what is no sum
  assert.deepEqual([...'Starter 671 zł netto; Enterprise 4 946 zł netto.'.matchAll(ZL_SUM)].map((m) => m[1]), ['671', '4 946']);
  assert.deepEqual([...'po kursie 4,50 zł za euro; to złożone; 5 złotych; 12.5 zł'.matchAll(ZL_SUM)], [], 'a rate, a longer word and a decimal are no sum');
});

// A2 + B1 (founder 2026-11-26, «А — блок после цен»; R68 п.5, the path «Polish page → button into the portal», test-design F4): the hub has ONE block of the next step, after the paragraph with the prices
// and before the list of articles, and every link into the portal on the Polish pages carries the sign-up address of the other pages with the attribution of its own surface. The values are written here
// as the product's contract (the portal address, the parameters), not read back from `pilotSignupUrl`: a change of `utm_content` or `utm_medium` in a component is red, and so is a change of the helper.
const PORTAL_PATH = 'https://webappski.com/en/portal/login';
const portalLinks = (html: string): URL[] => [...html.matchAll(/<a\b[^>]*>/g)].map((m) => attr(m[0], 'href')).filter((h): h is string => !!h && h.startsWith(PORTAL_PATH)).map((h) => new URL(h.replace(/&amp;/g, '&')));
/** `campaign` (CRO U1, 26.11): the Polish surfaces carry `utm_campaign=pl` (one filter in the portal's report gives the Polish path), the English ones no such key. The value is written here, not read from the helper. */
function assertPortalLink(url: URL, medium: string, where: string, campaign?: 'pl'): void {
  assert.equal(url.origin + url.pathname, PORTAL_PATH, `${where}: the button leads to the sign-up of the other pages`);
  assert.deepEqual(Object.fromEntries(url.searchParams), { start: 'typelessity', utm_source: 'typelessity.com', utm_medium: medium, utm_content: 'free-pilot', ...(campaign ? { utm_campaign: campaign } : {}) }, `${where}: the parameters`);
}

test('A2 the hub /pl has one block of the next step after the prices and before the list of articles; its button leads to the sign-up with the attribution `pl-hub` and `utm_campaign=pl`; the paragraph under the block no longer repeats the link (CRO H1/U1/H2)', () => {
  const m = main(page('/pl'));
  const blocks = [...m.matchAll(/<section\b[^>]*\bdata-hub-cta\b[^>]*>([\s\S]*?)<\/section>/g)];
  assert.equal(blocks.length, 1, 'the hub has exactly one block of the next step');
  const block = blocks[0]![1]!;
  // the order of the page: the last paid price, then the block, then the list of the articles
  const paid = DECIDED_TIERS.filter((t) => t.price > 0);
  const enterprise = paid[paid.length - 1]!;
  const lastPrice = new RegExp(`${enterprise.name}(?:\\s|&nbsp;)+${enterprise.price}(?:\\s|&nbsp;)?€`).exec(m);
  assert.ok(lastPrice, `the hub names ${enterprise.name} ${enterprise.price} €`);
  const at = blocks[0]!.index!;
  const list = m.indexOf('class="blog-archive__list"');
  assert.ok(list > -1, 'the list of articles is on the hub');
  assert.ok(lastPrice.index < at && at < list, 'the block stands after the prices and before the list of articles');
  // the block is the one of the end of an article: the Polish keys, one primary button, the second button to /how-it-works, the line under the button
  assert.equal(visible(/<h2\b[^>]*>[\s\S]*?<\/h2>/.exec(block)?.[0] ?? '').trim(), asRead(PL['blog.cta.title']), 'the title of the block');
  const primary = [...block.matchAll(/<a\b[^>]*\bvc-btn-primary\b[^>]*>[\s\S]*?<\/a>/g)];
  assert.equal(primary.length, 1, 'one primary button in the block');
  assert.equal(visible(primary[0]![0]).trim(), asRead(PL['blog.cta.button']), 'the label of the button');
  assert.ok(visible(block).includes(asRead(PL['blog.cta.note'])), 'the line under the button (what happens after the click)');
  assert.deepEqual([...block.matchAll(/<a\b[^>]*>/g)].map((a) => attr(a[0], 'href')?.replace(/&amp;/g, '&').split('?')[0]), [PORTAL_PATH, '/how-it-works'], 'the block has the button into the portal and the link to /how-it-works');
  // CRO H2: the paragraph under the block says only that the team helps if asked; the second link «Wypróbuj Free Pilot» (the same address, the same attribution) is gone
  const links = portalLinks(m);
  assert.equal(links.length, 1, 'the hub has one link into the portal: the button of the block');
  for (const [i, url] of links.entries()) assertPortalLink(url, 'pl-hub', `/pl, link ${i + 1}`, 'pl');
  assert.ok(visible(m).includes(asRead(PL['hub.next'])), 'the paragraph under the block is the key hub.next');
  assert.doesNotMatch(visible(m), /Wypróbuj Free Pilot:/, 'the paragraph under the block does not repeat the offer with a link');
});

test('A2 every Polish article ends with the block of the next step; its button leads to the sign-up with the attribution `blog`', () => {
  for (const s of plSlugs()) {
    const html = page(`/pl/blog/${s}`);
    const blocks = [...html.matchAll(/<section\b[^>]*\bdata-article-cta\b[^>]*>([\s\S]*?)<\/section>/g)];
    assert.equal(blocks.length, 1, `/pl/blog/${s}: exactly one block of the next step`);
    const primary = [...blocks[0]![1]!.matchAll(/<a\b[^>]*\bvc-btn-primary\b[^>]*>[\s\S]*?<\/a>/g)];
    assert.equal(primary.length, 1, `/pl/blog/${s}: one primary button`);
    assert.equal(visible(primary[0]![0]).trim(), asRead(PL['blog.cta.button']), `/pl/blog/${s}: the label of the button`);
    assertPortalLink(portalLinks(primary[0]![0])[0]!, 'blog', `/pl/blog/${s}`, 'pl');
  }
});

test('U1 the English articles carry no `utm_campaign` on the link into the portal (only the Polish surfaces say `pl`)', () => {
  const slugs = slugsOf(EN_DIR);
  assert.ok(slugs.length >= 1, 'there is at least one English article on disk');
  for (const s of slugs) {
    const links = portalLinks(page(`/blog/${s}`));
    assert.ok(links.length >= 1, `/blog/${s}: a link into the portal`);
    for (const url of links) assert.equal(url.searchParams.has('utm_campaign'), false, `/blog/${s}: no utm_campaign on the English article`);
  }
});

test('P7 the Polish pages speak Polish: no raw keys, no English value of a Polish key in <main>, a title and a description of their own, dates in Polish', () => {
  const hub = page('/pl');
  // the switch of the footer is the one line that differs by design (P8b holds it): cut the <li> that carries an `hreflang` link
  const noSwitch = (h: string) => h.replace(/<li\b[^>]*>\s*<a\b[^>]*\bhreflang="[^"]*"[^>]*>[\s\S]*?<\/a>\s*<\/li>/g, '');
  const fm = (h: string) => ({ header: visible(/<header\b[\s\S]*?<\/header>/.exec(h)?.[0] ?? ''), footer: visible(noSwitch(/<footer\b[\s\S]*?<\/footer>/.exec(h)?.[0] ?? '')) });
  assert.equal(fm(hub).header, fm(page('/blog')).header, 'the header of the hub is the English header of /blog');
  assert.equal(fm(hub).footer, fm(page('/blog')).footer, 'the footer of the hub is the English footer of /blog, but for the line of the switch');
  const RAW = /\b(?:nav|footer|seo|blog|list|hub|switch|cat)\.[A-Za-z]+\b/;
  for (const p of pages()) assert.doesNotMatch(visible(noMarkdown(p.html)).replace(/https?:\/\/\S+/g, ' ').replace(/\b[\w-]+\.(?:com|io|js|css|jpg|png|webp|svg|json|txt|xml|mdx?)\b/g, ' '), RAW, `${p.path} shows a raw key`);
  const checked = Object.keys(EN).filter((k) => /^(blog|list|cat)\./.test(k) && PL[k] !== undefined && PL[k] !== EN[k] && EN[k]!.length > 3);
  assert.ok(checked.length > 0, 'the set of checked keys is not empty');
  for (const p of pages().filter((x) => isPl(x.path))) {
    const body = visible(main(noMarkdown(p.html)));
    for (const k of checked) assert.ok(!body.includes(EN[k]!.replace(/\{\w+\}/g, '').trim()), `${p.path} shows the English value of ${k}`);
    assert.doesNotMatch(noMarkdown(p.html).replace(/<head>[\s\S]*<\/head>/, ''), /<time\b[^>]*>[^<]*\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/, `${p.path} a date in English`);
  }
  const title = (h: string) => /<title>([^<]*)<\/title>/.exec(h)![1]!;
  assert.notEqual(title(hub), title(page('/blog')));
  assert.ok(title(hub).length <= 60, `the title of the hub is ≤60: ${title(hub)}`);
  assert.ok(metas(hub, 'name', 'description')[0]!.length <= 155, 'the description of the hub is ≤155');
});

test('P8a every internal link in <main> of a Polish page is served; the back link of an article is /pl; the cards of the hub lead to /pl/blog/<slug>', () => {
  const routes = loadRoutes();
  const fs = distFilesystem(BROWSER);
  for (const p of pages().filter((x) => isPl(x.path))) {
    const hrefs = [...main(p.html).matchAll(/<a\b[^>]*>/g)].map((m) => attr(m[0], 'href')).filter((h): h is string => !!h && h.startsWith('/'));
    assert.ok(hrefs.length > 0, `${p.path} has internal links`);
    for (const h of hrefs) assert.equal(follow(routes, h.split(/[?#]/)[0]!, fs).answer.served, true, `${p.path} → ${h}`);
  }
  const hubHtml = main(page('/pl'));
  for (const s of plSlugs()) assert.ok(hubHtml.includes(`href="/pl/blog/${s}"`), `the hub has a card for ${s}`);
  for (const s of plSlugs()) {
    const html = page(`/pl/blog/${s}`);
    assert.match(/<a\b[^>]*class="blog-post__back"[^>]*>/.exec(html)?.[0] ?? '', /href="\/pl"/, 'back link → /pl');
    assert.ok(html.includes(encodeURIComponent(`${SITE}/pl/blog/${s}`)), `the share links carry the encoded Polish address of ${s}`);
  }
});

test('P8a the switch in the head of an article is there exactly when the page has a pair, and it points at the twin that the hreflang of the same page names', () => {
  const enSlugs = slugsOf(EN_DIR);
  const articles = pages().filter((p) => /^\/(pl\/)?blog\/[^/]+$/.test(p.path));
  assert.ok(articles.length >= enSlugs.length + plSlugs().length, 'every English and every Polish article is a prerendered page');
  // the header of an article as the build prints it: `<header _ngcontent-… class="blog-post__head">` (an attribute of the view comes first, so the tag is read by its class, not by its exact text)
  const head = (html: string) => /<header\b[^>]*\bclass="blog-post__head"[^>]*>[\s\S]*?<\/header>/.exec(html)?.[0] ?? '';
  for (const p of articles) {
    const other = isPl(p.path) ? 'en' : 'pl';
    const links = [...head(p.html).matchAll(/<a\b[^>]*>/g)].map((m) => m[0]).filter((t) => attr(t, 'hreflang') !== undefined);
    const twin = hreflangs(p.html).find((x) => x.hreflang === other);
    if (!twin) {
      assert.equal(links.length, 0, `${p.path}: no pair, so no switch (it would lead to a 404)`);
      continue;
    }
    assert.equal(links.length, 1, `${p.path}: a pair, so exactly one switch`);
    assert.equal(attr(links[0]!, 'href'), twin.href.slice(SITE.length), `${p.path}: the switch leads to the page that hreflang=${other} names`);
    assert.equal(attr(links[0]!, 'hreflang'), other, `${p.path}: hreflang of the switch`);
    assert.equal(attr(links[0]!, 'lang'), 'pl', `${p.path}: lang of the label («Czytaj po polsku» / «Ten artykuł po angielsku» are Polish text on both sides)`);
  }
});

// The three tags of the shell of a page (the application header and footer, not the `<header>` of an article): the language each one declares.
const shell = (html: string) => ({
  skip: /<a\b[^>]*\bclass="skip-link"[^>]*>/.exec(html)?.[0] ?? '',
  header: /<header\b[^>]*\bclass="vc-nav"[^>]*>/.exec(html)?.[0] ?? '',
  footer: /<footer\b[^>]*\bclass="vc-footer"[^>]*>/.exec(html)?.[0] ?? '',
});
// The links of the footer that name a language: the line of the switch.
const footerSwitches = (html: string): string[] => {
  const footer = /<footer\b[^>]*\bclass="vc-footer"[\s\S]*?<\/footer>/.exec(html)?.[0] ?? '';
  return [...footer.matchAll(/<a\b[^>]*>[^<]*<\/a>/g)].map((m) => m[0]).filter((t) => attr(t, 'hreflang') !== undefined);
};

test('P2b the shell of a Polish page is English and says so (lang="en" on the skip link, the header and the footer); the shell of an English page is untouched', () => {
  const all = pages();
  const polish = all.filter((p) => isPl(p.path));
  const english = all.filter((p) => !isPl(p.path));
  assert.ok(polish.length >= 2 && english.length >= 22, `the hub, an article and the English pages are all there (${polish.length} / ${english.length})`);
  for (const p of polish) {
    const t = shell(p.html);
    for (const [name, tag] of Object.entries(t)) {
      assert.ok(tag !== '', `${p.path}: the ${name} of the shell is in the page`);
      assert.equal(attr(tag, 'lang'), 'en', `${p.path}: the ${name} of the shell speaks English inside a Polish page (WCAG 3.1.2)`);
    }
  }
  for (const p of english) {
    const t = shell(p.html);
    for (const [name, tag] of Object.entries(t)) if (tag !== '') assert.equal(attr(tag, 'lang'), undefined, `${p.path}: the ${name} of an English page needs no lang of its own (the page has it)`);
    const sw = footerSwitches(p.html);
    assert.equal(sw.length, 1, `${p.path}: one line of the switch in the footer`);
    assert.equal(attr(sw[0]!, 'lang'), 'pl', `${p.path}: the label «Polski» is Polish text`);
    assert.equal(attr(sw[0]!, 'hreflang'), 'pl', `${p.path}: hreflang of the switch`);
  }
});

test('P8b the footer names the other language: «Polski» on an English page, «English» on a Polish one; it leads to the twin of the page, else to /pl (English page) or / (Polish page); every link is served', () => {
  const routes = loadRoutes();
  const fs = distFilesystem(BROWSER);
  const all = pages();
  assert.ok(all.length >= 24, `the switch is checked on every prerendered page (${all.length})`);
  for (const p of all) {
    const sw = footerSwitches(p.html);
    assert.equal(sw.length, 1, `${p.path}: one line of the switch in the footer`);
    const twin = hreflangs(p.html).find((x) => x.hreflang === (isPl(p.path) ? 'en' : 'pl'));
    const want = twin ? twin.href.slice(SITE.length) || '/' : isPl(p.path) ? '/' : '/pl';
    assert.equal(attr(sw[0]!, 'href'), want, `${p.path}: the footer leads to ${want}`);
    assert.match(sw[0]!, isPl(p.path) ? />English</ : />Polski</, `${p.path}: the label names the language it leads to`);
    assert.equal(attr(sw[0]!, 'hreflang'), isPl(p.path) ? 'en' : 'pl', `${p.path}: hreflang of the switch`);
    assert.equal(follow(routes, want, fs).answer.served, true, `${p.path}: ${want} is served`);
  }
  const at = (path: string) => attr(footerSwitches(page(path))[0]!, 'href');
  // A11 (2026-11-26): the first Polish article is not the Polish-only one any more (`best-ai-booking-widgets-2026` has an English twin and its footer leads there, P4b), so the control for
  // «a Polish article with no twin leads to the home page» is chosen from disk. TYL pairs (2026-11-26): the English Famulor text is in the repo, so no Polish article is without an English twin
  // and the control is no longer in the data; the Polish-only articles are the ones the list of e2e/comparison-pairs.ts names (none today), a different set on disk is a red of its own, and every
  // Polish-only article that exists is checked here (the loop is empty today). The rule itself stays held without the data by the synthetic slugs of src/app/lib/lang.spec.ts (L6, L7).
  const polishOnly = plSlugs().filter((s) => !slugsOf(EN_DIR).includes(s));
  assert.deepEqual(polishOnly, POLISH_ONLY_PAIRS.map((p) => p.slug).sort(), 'the Polish articles with no English twin are not the ones the list of pairs names');
  assert.deepEqual([at('/'), at('/pricing'), at('/pl'), ...polishOnly.map((s) => at(`/pl/blog/${s}`))], ['/pl', '/pl', '/', ...polishOnly.map(() => '/')], 'the home page and a page with no twin lead to the hub; the hub and a Polish article with no English twin lead to the home page');
});

// A11 (2026-11-26, FL-172): the first slug that exists in both languages, NAMED. P4 and P8a read the pairs from disk, so before A11 (no common slug) they ran over an empty list; here the
// pair is written out, so a pair that vanishes (a file renamed, a slug typed differently in one language) is red, and the switch is held on both sides: the hreflang records, the link in
// the head of the article (its target, its `hreflang`, its Polish label on both sides) and the line of the footer all lead to the twin.
function namedPair(PAIR: string): void {
  assert.ok(slugsOf(EN_DIR).includes(PAIR) && plSlugs().includes(PAIR), `${PAIR} is a file in both languages`);
  const en = `/blog/${PAIR}`;
  const pl = `/pl/blog/${PAIR}`;
  const locs = sitemapLocs().map((e) => e.loc);
  for (const p of [en, pl]) assert.ok(locs.includes(`${SITE}${p}`), `${p} is a <loc> of the sitemap`);
  const sides: Array<{ path: string; other: string; lang: 'en' | 'pl'; label: string }> = [
    { path: en, other: pl, lang: 'pl', label: EN['switch.articleToPl']! },
    { path: pl, other: en, lang: 'en', label: PL['switch.articleToEn']! },
  ];
  for (const { path, other, lang, label } of sides) {
    const html = page(path);
    const got = hreflangs(html);
    assert.deepEqual(got.map((x) => x.hreflang).sort(), ['en', 'pl', 'x-default'], `${path}: hreflang en, pl, x-default`);
    assert.deepEqual([got.find((x) => x.hreflang === 'en')!.href, got.find((x) => x.hreflang === 'pl')!.href, got.find((x) => x.hreflang === 'x-default')!.href], [`${SITE}${en}`, `${SITE}${pl}`, `${SITE}${en}`], `${path}: full URLs, x-default is the English page`);
    const head = /<header\b[^>]*\bclass="blog-post__head"[^>]*>[\s\S]*?<\/header>/.exec(html)?.[0] ?? '';
    const links = [...head.matchAll(/<a\b[^>]*>[^<]*<\/a>/g)].map((m) => m[0]).filter((t) => attr(t, 'hreflang') !== undefined);
    assert.equal(links.length, 1, `${path}: exactly one switch in the head of the article`);
    assert.equal(attr(links[0]!, 'href'), other, `${path}: the switch leads to ${other}`);
    assert.equal(attr(links[0]!, 'hreflang'), lang, `${path}: hreflang of the switch`);
    assert.equal(attr(links[0]!, 'lang'), 'pl', `${path}: the label is Polish text on both sides`);
    assert.match(links[0]!, new RegExp(`>${label}<`), `${path}: the label of the switch is «${label}»`);
    const footer = footerSwitches(html);
    assert.equal(footer.length, 1, `${path}: one line of the switch in the footer`);
    assert.equal(attr(footer[0]!, 'href'), other, `${path}: the footer leads to the twin, not to the hub`);
  }
}

test('P4b the article best-ai-booking-widgets-2026 and every pair the list names for both languages are pairs: both pages name each other in hreflang, carry the switch in the head, and the footer of each leads to the twin', () => {
  for (const PAIR of ['best-ai-booking-widgets-2026', ...BOTH_PAIRS.map((p) => p.slug)]) namedPair(PAIR);
});

test('P9 weight: the Polish article text and the Polish strings are in no chunk an English page loads first', () => {
  const js = (f: string) => readFileSync(join(BROWSER, f), 'utf8');
  const closure = (html: string): Set<string> => {
    const seen = new Set<string>();
    const queue = [...(html.match(/(?<=rel="modulepreload" href=")chunk-[A-Z0-9]{8}\.js/g) ?? []), ...(html.match(/(?<=src=")main-[A-Z0-9]{8}\.js/g) ?? [])];
    while (queue.length) {
      const f = queue.pop()!;
      if (seen.has(f) || !existsSync(join(BROWSER, f))) continue;
      seen.add(f);
      for (const m of js(f).matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([\w.-]+\.js)["']/g)) queue.push(m[1]!);
    }
    return seen;
  };
  const run = (s: string, not: string[]): string | undefined => (s.match(/[A-Za-z0-9 ,.-]{24,}/g) ?? []).map((x) => x.trim()).find((x) => x.length >= 24 && !not.some((n) => n.includes(x)));
  const slug = plSlugs()[0]!;
  const f = plFile(slug);
  const bodyMarker = run(f.content, [String(f.data['title']), String(f.data['description'])]);
  const enValues = Object.values(EN);
  const strMarker = Object.values(PL).map((v) => run(v, enValues)).find((x): x is string => !!x);
  // the Polish words of /pl/dla-tworcow-stron are a content file of their own: a digit stands for a constant put in at run time, so it ends a run
  const pageMarker = run(WEB_DEVELOPERS_PL.capsule.replace(/\d+/g, '|'), enValues);
  assert.ok(bodyMarker && strMarker && pageMarker, 'all three markers exist');
  const files = readdirSync(BROWSER).filter((n) => n.endsWith('.js'));
  for (const m of [bodyMarker!, strMarker!, pageMarker!]) {
    assert.ok(files.some((n) => js(n).includes(m)), `control: «${m}» is in at least one .js of dist`);
    for (const p of pages().filter((x) => !isPl(x.path))) for (const c of closure(p.html)) assert.ok(!js(c).includes(m), `${p.path} loads «${m}» in ${c}`);
  }
});

test('P10 the slim indexes and the slug lists are the manifests without bodies, same order', async () => {
  const idx = await import('../src/app/lib/blog-index.pl.generated');
  const man = await import('../src/app/lib/blog-manifest.pl.generated');
  assert.deepEqual(idx.BLOG_INDEX_PL.map((e) => e.slug), man.BLOG_POSTS_PL.map((p) => p.slug));
  const slugs = await import('../src/app/lib/blog-slugs.generated');
  const en = await import('../src/app/lib/blog-manifest.generated');
  assert.deepEqual([...slugs.EN_SLUGS], en.BLOG_SLUGS, 'EN_SLUGS = the English manifest');
  assert.deepEqual([...slugs.PL_SLUGS], man.BLOG_SLUGS_PL, 'PL_SLUGS = the Polish manifest');
});
