import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { COMPARISON_PAIRS } from './comparison-pairs';
import { DECIDED_TIERS } from './price-decision-2026-11-25';
import { ZL_SUM, zlOf, zlotySaysTooMuch } from './zloty-guard';
import { zloty } from '../src/app/lib/zloty';
import { HOME } from '../src/app/pages/home/home.content';

// TYL-ZL-ARTICLES (founder 2026-12-07, «Да, злоты на странице для создателей сайтов тоже, и в статьях!»; the rule of 06.12: «просто напиши для них сумму в польских злотых», the sum = the euro price × 4,5 rounded half up, «netto»,
// no rate, no date, no «ok.», no word about the invoice). The Polish articles print OUR three paid prices in euro («149 € netto»); a Pole is invoiced in złoty, so the sum in złoty stands right after each of them, in the same
// cell or sentence: «149 € netto (671 zł netto)». The class this file holds, on the SOURCES of the articles (`src/assets/content/blog/pl/*.mdx`, as written: no-break spaces are NOT folded, so a plain space before «zł» is red):
//   P1 after each price of ours in euro stands exactly « netto (<sum> netto)», where <sum> is what the code of the site prints for that tier (`zloty()` of src/app/lib/zloty.ts, from `HOME.pricing.tiers`): not a literal here;
//   P2 no sum in złoty stands anywhere else: not after a vendor's price («149 USD» of Housecall Pro, «49,90 €» of meetergo's Premium Solo; the price of its ended Black Friday offer is held out of the articles by e2e/meetergo-offer-over.spec.ts), not inside a vendor's quote, not alone; and no «zł» that is not such a sum («4,50 zł»);
//   P3 inside the brackets of a sum nothing but the sum: no rate, no date, no «ok.», no word about the invoice (zlotySaysTooMuch of e2e/zloty-guard.ts, the rule of the hub; read on the brackets, not on the line:
//      the lines that carry our prices carry «stan na 05.12.2026» of the euro prices too, and that date stays);
//   P4 the English articles carry no «zł» at all.
//   P5 (TYL-ZL-ARTICLES part 3, F3 of the test design) no Polish text says that we settle, invoice or take payment in euro («rozliczać się w euro», «faktura w euro», «zapłacisz w euro»): a Pole is invoiced in złoty,
//      and the pages do not write a word about the invoice at all.
// A vendor's price is never converted: the guard reads the price of a vendor only to refuse a sum next to it. The vendor's own words with a number of ours («€79 and €149 a month» of meetergo) are cut out of P1 as in
// src/app/lib/price-labels.spec.ts (quotedVendorPrices of e2e/comparison-pairs.ts). The hub, the page for web developers and every non-Polish page are held by pl-section 1i and webdev-page Z1; the rules ZL_SUM and zlotySaysTooMuch are theirs, moved to e2e/zloty-guard.ts.

const BLOG = new URL('../src/assets/content/blog/', import.meta.url);
const PL_DIR = new URL('pl/', BLOG);
const files = (dir: URL): string[] => readdirSync(dir).filter((f) => f.endsWith('.mdx')).sort();
const read = (dir: URL, file: string): string => readFileSync(new URL(file, dir), 'utf8');
const NBSP = '\u00a0';

// ── what the code of the site says our prices are ─────────────────────────────────────────────────────────────────────────────────
const PAID = [1, 2, 3].map((i) => HOME.pricing.tiers[i]!);
const amountOf = (price: string): number => Number(price.replace(/\D/g, ''));
/** 149 → «671 zł» as the code prints it (a no-break space inside); the three paid amounts of the site. */
const SUM_OF = new Map(PAID.map((t) => [amountOf(t.price), zloty(t.price)] as const));
/** 149 → «149»; 1099 → «1[ ,.]?099» (a thousands separator may be a space, a no-break space, a comma or a dot, or none). */
const amountSource = (n: number): string => (n >= 1000 ? `${Math.floor(n / 1000)}[ ,.${NBSP}]?${String(n % 1000).padStart(3, '0')}` : String(n));
const AMOUNTS = [...SUM_OF.keys()].map(amountSource).join('|');
/** A price of ours in euro, the Polish form: the amount, a space or a no-break space or none, «€»; not after a digit, a separator or a euro sign, not before a digit or a decimal part. */
const OUR_PRICE_SOURCE = `(?<![\\d.,€])(${AMOUNTS})(?![\\d]|[.,]\\d)[${NBSP} ]?€`;
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ZL_TOKEN = /(?<!\p{L})zł(?!\p{L})/gu;

const cutsOf = (slug: string): string[] => (COMPARISON_PAIRS.find((p) => p.slug === slug)?.quotedVendorPrices ?? []).filter((q) => q.lang === 'pl').map((q) => q.words);
/** The source with the vendor's own words that carry a number of ours replaced by § of the same length (the line and the column of everything else stay). */
const cutQuotes = (source: string, cuts: readonly string[]): string => cuts.reduce((text, words) => text.split(words).join('§'.repeat(words.length)), source);
const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;
/** What may follow the sum inside the brackets: nothing, or the limit of the plan the sentence names («; do 500»: the Housecall Pro lists print «(671 zł netto; do 500)»). A rate, a date or any other word is not a limit. */
const LIMIT = '(?:; do \\d+)?';
const pairOf = (amount: number): RegExp => new RegExp(`^[${NBSP} ]netto \\(${escapeRe(SUM_OF.get(amount)!)}[${NBSP} ]netto${LIMIT}\\)`);

interface Hit { readonly index: number; readonly end: number; readonly text: string; readonly amount: number }
const ourPrices = (text: string): Hit[] => [...text.matchAll(new RegExp(OUR_PRICE_SOURCE, 'g'))].map((m) => ({ index: m.index!, end: m.index! + m[0].length, text: m[0], amount: Number(m[1]!.replace(/\D/g, '')) }));

/** P1: the sum of the code after each price of ours. */
function pairingProblems(source: string, cuts: readonly string[] = []): string[] {
  const text = cutQuotes(source, cuts);
  return ourPrices(text).filter((h) => !pairOf(h.amount).test(text.slice(h.end))).map((h) => `line ${lineAt(text, h.index)}: «${h.text.replace(/\u00a0/g, ' ')}» is not followed by « netto (${SUM_OF.get(h.amount)!.replace(/\u00a0/g, ' ')} netto)», or with «; do N» before the bracket closes (the no-break space inside the sum is the code's)`);
}

/** P2: a sum in złoty stands only right after a price of ours with «netto»; every «zł» is such a sum. `flat` folds the no-break spaces one for one, so the columns stay. */
function strangersProblems(source: string): string[] {
  const flat = source.replace(/[\u00a0\u202f]/g, ' ');
  const after = new RegExp(`${OUR_PRICE_SOURCE} netto \\($`);
  const out: string[] = [];
  const sums = new Set<number>();
  for (const m of flat.matchAll(ZL_SUM)) {
    sums.add(m.index! + m[0].length - 2);
    if (!after.test(flat.slice(0, m.index!))) out.push(`line ${lineAt(flat, m.index!)}: the sum «${m[0]}» does not stand right after a price of ours in euro with its «netto»`);
  }
  for (const m of flat.matchAll(ZL_TOKEN)) if (!sums.has(m.index!)) out.push(`line ${lineAt(flat, m.index!)}: «zł» that is no sum of the form «N zł»`);
  return out;
}

/** P3: the brackets that hold a sum hold nothing but the sum. */
function bracketProblems(source: string): string[] {
  const flat = source.replace(/[\u00a0\u202f]/g, ' ');
  return [...flat.matchAll(/\([^()]*(?<!\p{L})zł(?!\p{L})[^()]*\)/gu)].flatMap((m) => zlotySaysTooMuch(m[0]).map((p) => `line ${lineAt(flat, m.index!)}: ${p}`));
}

const articleProblems = (source: string, slug: string): string[] => [...pairingProblems(source, cutsOf(slug)), ...strangersProblems(source), ...bracketProblems(source)];
/** P4. */
const englishProblems = (source: string): string[] => [...source.matchAll(ZL_TOKEN)].map((m) => `line ${lineAt(source, m.index!)}: «zł» in an English article`);

const PL_FILES = files(PL_DIR);
const EN_FILES = files(BLOG);
const slugOf = (file: string): string => file.replace(/\.mdx$/, '');

// ── the real texts ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

test('the sums of the code are the decided ones: 149, 369 and 1099 € × 4,5 rounded half up, «N zł» with a no-break space inside (the rate and the rounding are typed once, in e2e/zloty-guard.ts)', () => {
  assert.deepEqual(PAID.map((t) => t.name), ['Starter', 'Pro', 'Enterprise']);
  const decided = DECIDED_TIERS.filter((t) => t.price > 0);
  assert.deepEqual(PAID.map((t) => amountOf(t.price)), decided.map((t) => t.price), 'the paid tiers of the site are the decided ones');
  assert.deepEqual(PAID.map((t) => amountOf(zloty(t.price))), decided.map((t) => zlOf(t.price)), 'the sums of the code are the decided ones');
  for (const sum of SUM_OF.values()) assert.match(sum, /^\d+\u00a0zł$/, 'the Polish form: the number, U+00A0, «zł»');
});

test('every Polish article: after each price of ours in euro stands its sum in złoty from the code, «netto» after both, and no other sum, rate, date, «ok.» or word about the invoice stands in the brackets', () => {
  assert.ok(PL_FILES.length >= 8, 'the Polish articles are read');
  for (const file of PL_FILES) assert.deepEqual(articleProblems(read(PL_DIR, file), slugOf(file)), [], `pl/${file}`);
});

test('the guard is not empty: each paid amount of the site is found in the ten-tool comparison with its sum, and some pair carries ours too; the euro prices and the sums are as many', () => {
  const summary = read(PL_DIR, 'best-ai-booking-widgets-2026.mdx');
  const inSummary = ourPrices(cutQuotes(summary, cutsOf('best-ai-booking-widgets-2026')));
  for (const amount of SUM_OF.keys()) assert.ok(inSummary.some((h) => h.amount === amount), `the summary names ${amount} €`);
  let prices = 0;
  let sums = 0;
  for (const file of PL_FILES) {
    const text = read(PL_DIR, file);
    prices += ourPrices(cutQuotes(text, cutsOf(slugOf(file)))).length;
    sums += [...text.replace(/[\u00a0\u202f]/g, ' ').matchAll(ZL_SUM)].length;
  }
  assert.ok(prices > inSummary.length, 'a pair names our prices (a guard that reads only the summary)');
  const limitForm = PL_FILES.reduce((n, file) => n + (read(PL_DIR, file).match(/netto; do \d+\)/g) ?? []).length, 0);
  assert.ok(limitForm > 0, 'the form «(671 zł netto; do 500)» of the Housecall Pro lists is on the page (a limit the guard never reads is a dead branch)');
  assert.equal(sums, prices, `the sums in złoty (${sums}) are as many as the prices of ours in euro (${prices})`);
});

test('P4 no English article carries «zł»', () => {
  assert.ok(EN_FILES.length >= 10, 'the English articles are read');
  for (const file of EN_FILES) assert.deepEqual(englishProblems(read(BLOG, file)), [], file);
});

// ── P5: no Polish text says that we settle in euro ────────────────────────────────────────────────────────────────────────────────

/** The words of settling, invoicing or paying, then «w euro» (`\p{L}`, not `\w`: in JS `\w` is ASCII, «rozlicz\w*» would stop before the «ć» of «rozliczać»; `\s` reads the no-break space too). */
const SETTLES_IN_EURO = /(rozlicz\p{L}*|faktur\p{L}*|płac\p{L}*|płać\p{L}*|płat\p{L}*|zapłac\p{L}*|zapłać\p{L}*)[\s\u00a0]+(się[\s\u00a0]+)?w[\s\u00a0]+euro/giu;
const SRC = new URL('../src/', import.meta.url);
/** Every Polish text a visitor reads on the landing as a source: the eight articles, the page for web developers and the Polish dictionary of the site. */
const POLISH_TEXTS: ReadonlyArray<{ readonly name: string; readonly source: string }> = [
  ...PL_FILES.map((file) => ({ name: `blog/pl/${file}`, source: read(PL_DIR, file) })),
  ...['app/pages/for-web-developers/for-web-developers.content.pl.ts', 'app/i18n/translations.pl.ts'].map((file) => ({ name: file, source: readFileSync(new URL(file, SRC), 'utf8') })),
];
const settlesInEuro = (source: string): string[] => [...source.matchAll(SETTLES_IN_EURO)].map((m) => `line ${lineAt(source, m.index!)}: «${m[0].replace(/\u00a0/g, ' ')}»`);

test('P5 no Polish article, no Polish text of the page for web developers and no Polish string of the site says that we settle, invoice or take payment in euro', () => {
  assert.ok(POLISH_TEXTS.length >= 10, 'the Polish texts are read');
  for (const { name, source } of POLISH_TEXTS) assert.deepEqual(settlesInEuro(source), [], name);
});

test('P5 mutants: the sentence that stood at typelessity-vs-housecall-pro.mdx:199, and the other forms of the class, are red in every Polish text; the true words about the euro stay green', () => {
  const housecall = POLISH_TEXTS.find((x) => x.name.endsWith('typelessity-vs-housecall-pro.mdx'))!.source;
  const anchor = `Chcesz zacząć od planu Free Pilot 0${NBSP}€ do 50 zgłoszeń`;
  assert.ok(housecall.includes(anchor), 'the item of Housecall Pro is in the source');
  const restored = housecall.replace('- **Chcesz zacząć od planu Free Pilot', `- **Chcesz rozliczać się w${NBSP}euro i${NBSP}zacząć od planu Free Pilot`);
  assert.notEqual(restored, housecall, 'the mutant «the sentence of 199 restored» changes nothing');
  assert.notDeepEqual(settlesInEuro(restored), [], 'the sentence that stood at line 199 («Chcesz rozliczać się w euro i zacząć od planu Free Pilot…») stays green');
  for (const sentence of [
    `Chcesz rozliczać się w${NBSP}euro.`, 'Zapłacisz w euro.', 'Zapłacisz w\u00a0euro.', 'Faktura w euro.', 'Faktury w euro co miesiąc.', 'Płatności w euro są możliwe.', 'Płatność w\u00a0euro.',
    'Rozliczamy się w euro.', 'Rozliczamy w euro.', 'Płacisz w euro.', 'Płacić w euro.',
  ]) for (const { name, source } of POLISH_TEXTS) assert.notDeepEqual(settlesInEuro(`${source}\n\n${sentence}\n`), [], `${name}: «${sentence}» stays green`);
  // the true words about the euro are no claim about our settling: the plans in euro, the price of a vendor, a payment we do not take
  for (const legal of [`Plany w${NBSP}euro za miesiąc.`, `Płatności od Twoich klientów Typelessity nie przyjmuje.`, `Ceny w${NBSP}euro, tak jak na stronie.`, `przy rozliczeniu rocznym w${NBSP}euro`, 'Ceny podajemy w euro, a obok w złotych.'])
    assert.deepEqual(settlesInEuro(legal), [], `a true sentence is red: ${legal}`);
});

// ── the class, by mutants of the real texts (in memory only: the files of src/assets/content/blog are never written) ───────────────

/** Every price of ours in every Polish article, each mutated on its own: `mutate(tail, amount)` returns the new text after the euro sign; the finding must be on that very line. */
function mutantsEverywhere(what: string, mutate: (tail: string, amount: number) => string, only: (source: string, slug: string) => string[] = articleProblems): number {
  let n = 0;
  for (const file of PL_FILES) {
    const source = read(PL_DIR, file);
    const slug = slugOf(file);
    const text = source;
    for (const h of ourPrices(cutQuotes(source, cutsOf(slug)))) {
      const m = pairOf(h.amount).exec(text.slice(h.end));
      assert.ok(m, `${file} line ${lineAt(text, h.index)}: the real text has no tail to mutate (the real text is red)`);
      const mutated = text.slice(0, h.end) + mutate(m![0], h.amount) + text.slice(h.end + m![0].length);
      assert.notEqual(mutated, text, `${file}: the mutant «${what}» changes nothing`);
      const found = only(mutated, slug).filter((p) => p.startsWith(`line ${lineAt(text, h.index)}:`));
      assert.ok(found.length > 0, `${file} line ${lineAt(text, h.index)}: the mutant «${what}» on «${h.text}» is green`);
      n++;
    }
  }
  return n;
}
const sumNumber = (amount: number): string => SUM_OF.get(amount)!.replace(/\D/g, '');

test('mutants of the pairing: a wrong sum, no sum, a plain space before «zł», no «netto» after the sum, the sum of another tier — each is red on every price of ours in every Polish article', () => {
  const real = mutantsEverywhere('no sum', (tail) => tail.slice(0, tail.indexOf(' (')));
  assert.ok(real > 0);
  mutantsEverywhere('672 instead of 671 (one more)', (tail, amount) => tail.replace(sumNumber(amount), String(Number(sumNumber(amount)) + 1)));
  mutantsEverywhere('one less', (tail, amount) => tail.replace(sumNumber(amount), String(Number(sumNumber(amount)) - 1)));
  mutantsEverywhere('the sum of the old rate 4,40', (tail, amount) => tail.replace(sumNumber(amount), String(Math.round((amount * 4.4)))));
  mutantsEverywhere('the euro price printed as the sum («149 zł»)', (tail, amount) => tail.replace(sumNumber(amount), String(amount)));
  mutantsEverywhere('a plain space before «zł»', (tail) => tail.replace(`${NBSP}zł`, ' zł'));
  mutantsEverywhere('no «netto» after the sum', (tail) => tail.replace(/[\u00a0 ]netto(?=(?:; do \d+)?\)$)/, ''));
  mutantsEverywhere('«brutto» after the sum', (tail) => tail.replace(/netto(?=(?:; do \d+)?\)$)/, 'brutto'));
  mutantsEverywhere('something after the sum that is no limit of the plan (the limit is «; do N»)', (tail) => tail.replace(/\)$/, '; do końca roku)'));
  mutantsEverywhere('the limit with a comma instead of the semicolon', (tail) => tail.replace(/\)$/, ', do 500)'));
  mutantsEverywhere('the sum of the next tier', (tail, amount) => {
    const all = [...SUM_OF.keys()];
    return tail.replace(sumNumber(amount), sumNumber(all[(all.indexOf(amount) + 1) % all.length]!));
  });
  mutantsEverywhere('the sum without brackets', (tail) => tail.replace(' (', ', ').replace(/\)$/, ''));
});

test('mutants of the brackets: a rate, a date, «ok.» or a word about the invoice put next to the sum is red on every price of ours in every Polish article (on the brackets alone, as well as on the whole)', () => {
  const brackets = (source: string): string[] => bracketProblems(source);
  mutantsEverywhere('a rate', (tail) => tail.replace(/\)$/, ', kurs 4,50)'), brackets);
  mutantsEverywhere('a date', (tail) => tail.replace(/\)$/, ', stan na 07.12.2026)'), brackets);
  mutantsEverywhere('a date in the other order', (tail) => tail.replace(/\)$/, ', 2026-12-07)'), brackets);
  mutantsEverywhere('«ok.» before the sum', (tail) => tail.replace('(', '(ok. '), brackets);
  mutantsEverywhere('the invoice', (tail) => tail.replace(/\)$/, ', na fakturze)'), brackets);
  mutantsEverywhere('a rate (whole guard)', (tail) => tail.replace(/\)$/, ', kurs 4,50)'));
  mutantsEverywhere('a date (whole guard)', (tail) => tail.replace(/\)$/, ', stan na 07.12.2026)'));
});

test('mutants of the scope: a sum after a vendor\'s price, inside a vendor\'s quote, alone, or as a rate is red; in an English article any «zł» is red; the real texts stay green', () => {
  let vendor = 0;
  for (const file of PL_FILES) {
    const source = read(PL_DIR, file);
    const slug = slugOf(file);
    assert.deepEqual(articleProblems(source, slug), [], `${file}: the real text is green before the mutant`);
    const ours = new Set(ourPrices(cutQuotes(source, cutsOf(slug))).map((h) => h.index));
    // a price of a vendor: a number, a no-break space, «€» or «USD» (the notation of the Polish articles); the ones that are ours are skipped
    for (const m of source.matchAll(/(?<![\d.,])\d+(?:,\d+)?[\u00a0 ](?:€|USD(?!\w))/g)) {
      if (ours.has(m.index!)) continue;
      const end = m.index! + m[0].length;
      const mutated = `${source.slice(0, end)} (${SUM_OF.get([...SUM_OF.keys()][0]!)!}${NBSP}netto)${source.slice(end)}`;
      assert.ok(strangersProblems(mutated).some((p) => p.startsWith(`line ${lineAt(mutated, m.index!)}:`)), `${file} line ${lineAt(source, m.index!)}: a sum after the vendor's «${m[0]}» is green`);
      vendor++;
    }
    for (const mutant of [`\n\nWe liczymy to po kursie 4,50 zł za euro.\n`, `\n\nCena 12 zł.\n`, `\n\nTo kosztuje 1 000 zł netto.\n`]) assert.notDeepEqual(strangersProblems(source + mutant), [], `${file}: a «zł» alone stays green: ${mutant.trim()}`);
  }
  assert.ok(vendor > 20, `the vendor's prices are found and each one refuses a sum (${vendor})`);
  // a sum inside the vendor's own quote (meetergo) and next to the vendor's «149 USD» (Housecall Pro): the two cases of the scope, by name
  const meetergo = read(PL_DIR, 'typelessity-vs-meetergo-mira.mdx');
  const quote = cutsOf('typelessity-vs-meetergo-mira')[0]!;
  assert.ok(meetergo.includes(quote), 'the quote of meetergo is in the source');
  assert.notDeepEqual(strangersProblems(meetergo.replace(quote, `${quote} (671${NBSP}zł${NBSP}netto)`)), [], 'a sum inside the quote of meetergo');
  const housecall = read(PL_DIR, 'typelessity-vs-housecall-pro.mdx');
  assert.ok(housecall.includes(`Essentials 149${NBSP}USD`), 'the 149 USD of Housecall Pro is in the source');
  assert.notDeepEqual(strangersProblems(housecall.replace(`Essentials 149${NBSP}USD`, `Essentials 149${NBSP}USD (671${NBSP}zł${NBSP}netto)`)), [], 'a sum after the 149 USD of Housecall Pro');
  // the English articles
  for (const file of EN_FILES) {
    const source = read(BLOG, file);
    assert.notDeepEqual(englishProblems(`${source}\n\nStarter €149 (671 zł).\n`), [], `${file}: a «zł» in an English article stays green`);
    assert.notDeepEqual(englishProblems(`${source}\n\n671${NBSP}zł netto\n`), [], `${file}: a sum with a no-break space in an English article stays green`);
  }
});

test('the finders read the forms of the class and refuse what is no price or no sum', () => {
  const ours = (s: string): number[] => ourPrices(s).map((h) => h.amount);
  assert.deepEqual(ours(`Starter 149${NBSP}€${NBSP}netto, Pro 369 € netto i Enterprise 1099${NBSP}€`), [149, 369, 1099]);
  assert.deepEqual(ours(`Enterprise 1${NBSP}099${NBSP}€ netto; Enterprise 1 099 € netto; Enterprise 1,099 € netto`), [1099, 1099, 1099]);
  assert.deepEqual(ours(`Essentials 149${NBSP}USD; Suite 49,50${NBSP}€; 2149 €; 0,149 €; 1499 €; „€79 and €149 a month”; Free Pilot 0${NBSP}€`), [], 'a vendor figure, another amount that contains ours and the free plan are not ours');
  assert.deepEqual(pairingProblems(`Starter 149${NBSP}€${NBSP}netto (${SUM_OF.get(149)!}${NBSP}netto), Pro 369${NBSP}€${NBSP}netto (${SUM_OF.get(369)!}${NBSP}netto).`), []);
  assert.notDeepEqual(pairingProblems(`Starter 149${NBSP}€${NBSP}netto.`), []);
  assert.notDeepEqual(pairingProblems(`Starter 149${NBSP}€${NBSP}netto (${SUM_OF.get(369)!}${NBSP}netto).`), [], 'the sum of another tier');
  assert.deepEqual(pairingProblems(`FAQ: „€79 and €149 a month in the first year, then €99 and €179”.`, ['€79 and €149 a month in the first year, then €99 and €179']), [], 'the vendor quote is cut');
  assert.deepEqual(strangersProblems(`Starter 149${NBSP}€${NBSP}netto (${SUM_OF.get(149)!}${NBSP}netto); złożony tekst o złotych.`), [], 'a longer word with «zł» is no «zł»');
});
