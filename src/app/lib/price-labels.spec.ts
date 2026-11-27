import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMPARISON_PAIRS, EN_PAIRS, PL_PAIRS, type ComparisonPair } from '../../../e2e/comparison-pairs';
import { DECIDED_TIERS } from '../../../e2e/price-decision-2026-11-25';

// The tax label on OUR prices in the comparison articles (FL-177), in the commit tier (`npm test`), on the source of every article that can print them: the ten-tool comparison of A11 and each pair.
// The decision of the founder (2026-11-26, B2, variant A): the Polish pages say «netto» after each of the three paid prices and nothing else («bez VAT», «+ 23 % VAT», «brutto» are not the label);
// the English pages carry no label at all (the bare price is true: the seller is not a VAT payer, Terms §4.3). The hub `/pl` is held by pl-section 1h on the built page; the English surfaces and
// llms files by price-decision.spec.ts and llms-pricing.spec.ts. Until this file nothing read the articles: a Polish article could lose «netto» or gain «bez VAT», an English one could gain
// «excl. VAT» next to «€149», and every guard stayed green.
//
// What is OUR price: one of the paid amounts of the decision (DECIDED_TIERS, not typed here), written with the euro sign or EUR — «149 €», «1099 €», «1 099 €», «€149», «€1,099», «149 EUR» — and not with a dollar
// sign, and not inside a vendor's own words that the pair's entry lists (quotedVendorPrices of e2e/comparison-pairs.ts: meetergo's «€79 and €149 a month»). «Free Pilot 0 €» / «€0» carries no label. A vendor's
// figure in dollars («$149 Essentials») is not ours and never gets the label. The text is read line by line (a table cell is a line of the source), with tags, no-break spaces and link targets removed.

type Lang = 'en' | 'pl';

const PAID = DECIDED_TIERS.filter((t) => t.price > 0).map((t) => t.price);
/** 149 → «149»; 1099 → «1[ ,.]?099» (a thousands separator may be a space, a comma or a dot, or none). */
const amountSource = (n: number): string => (n >= 1000 ? `${Math.floor(n / 1000)}[ ,.]?${String(n % 1000).padStart(3, '0')}` : String(n));
const AMOUNTS = PAID.map(amountSource).join('|');
const EURO = '(?:€|EUR)';
/** The amount, then the euro sign («149 €»); not preceded by a digit, a separator or a euro sign, and not followed by a digit or a decimal part. A dollar figure has no euro sign, so it is never read as ours. */
const AMOUNT_FIRST = `(?<![\\d.,€])(?:${AMOUNTS})(?![\\d]|[.,]\\d)\\s?${EURO}`;
/** The euro sign, then the amount («€149»). */
const EURO_FIRST = `(?<!\\w)${EURO}\\s?(?:${AMOUNTS})(?![\\d]|[.,]\\d)`;
const OUR_PRICE = new RegExp(`${AMOUNT_FIRST}|${EURO_FIRST}`, 'g');

/** How far from the price a label counts as «next to it». */
const WINDOW = 40;
/** The Polish label class: the word «netto» is the only one allowed; everything else that says what the price does with the tax is a different label. */
const PL_OTHER_LABEL = /\bVAT\b|\bbrutto\b|\b23\s?%|\bpodat\w*/i;
/** The English class: no label at all (VAT, net, gross, excl./incl., tax, the Russian «НДС»); a vendor's label in his own cell or quote is out of reach of the window by construction (his price is not ours). */
const EN_ANY_LABEL = /\bVAT\b|\bnetto\b|\bbrutto\b|\bnet\b|\bgross\b|\b(?:excl|incl)\b|\btax(?:es)?\b|НДС/i;

const EN_DIR = new URL('../../assets/content/blog/', import.meta.url);
const PL_DIR = new URL('pl/', EN_DIR);
const read = (lang: Lang, slug: string): string => readFileSync(new URL(`${slug}.mdx`, lang === 'en' ? EN_DIR : PL_DIR), 'utf8');

const A11: ComparisonPair = {
  slug: 'best-ai-booking-widgets-2026', vendor: '', vendorPattern: '', hasEn: true, hasPl: true,
};
/** The articles that can print our prices, per language: A11 and every pair that exists in that language. */
const articles = (lang: Lang): readonly ComparisonPair[] => [A11, ...(lang === 'en' ? EN_PAIRS : PL_PAIRS)];

const cutsOf = (pair: ComparisonPair, lang: Lang): string[] => (pair.quotedVendorPrices ?? []).filter((q) => q.lang === lang).map((q) => q.words);

/** The lines of a source as the reader has them: no tags, no link targets, no-break spaces as spaces, the pair's quoted vendor prices cut out. */
function linesOf(source: string, cuts: readonly string[] = []): string[] {
  return source.split('\n').map((raw) => {
    let line = raw.replace(/[\u00a0\u202f]|&nbsp;/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\]\([^)]*\)/g, ']');
    for (const words of cuts) line = line.split(words).join(' § ');
    return line.replace(/[ \t]+/g, ' ');
  });
}

interface Hit { readonly line: number; readonly start: number; readonly end: number; readonly text: string }

function ourPrices(lines: readonly string[]): Hit[] {
  return lines.flatMap((line, i) => [...line.matchAll(OUR_PRICE)].map((m) => ({ line: i + 1, start: m.index!, end: m.index! + m[0].length, text: m[0] })));
}

/** The findings of one article text; empty = the class holds. A finding says the line and what stands wrong. */
function findings(lang: Lang, lines: readonly string[]): string[] {
  const out: string[] = [];
  for (const h of ourPrices(lines)) {
    const line = lines[h.line - 1]!;
    const near = line.slice(Math.max(0, h.start - WINDOW), Math.min(line.length, h.end + WINDOW));
    if (lang === 'pl') {
      if (!/^\s*netto\b/i.test(line.slice(h.end))) out.push(`line ${h.line}: «${h.text}» has no «netto» after it`);
      const other = PL_OTHER_LABEL.exec(near);
      if (other) out.push(`line ${h.line}: «${h.text}» has «${other[0]}» beside it (the label is the word «netto» only)`);
    } else {
      const label = EN_ANY_LABEL.exec(near);
      if (label) out.push(`line ${h.line}: «${h.text}» has «${label[0]}» beside it (the English pages carry no tax label)`);
    }
  }
  return out;
}

const check = (lang: Lang, text: string, cuts: readonly string[] = []): string[] => findings(lang, linesOf(text, cuts));

// ── the real texts ────────────────────────────────────────────────────────────────────────────────────────────────────────────

for (const lang of ['pl', 'en'] as const) {
  test(`every ${lang === 'pl' ? 'Polish' : 'English'} article holds the label class on our prices: ${lang === 'pl' ? '«netto» after each, no «bez VAT» / «+ VAT» / «brutto» / «23 %» beside it' : 'no VAT, net, netto, excl., incl. beside any'}`, () => {
    for (const pair of articles(lang)) {
      assert.deepEqual(check(lang, read(lang, pair.slug), cutsOf(pair, lang)), [], `${lang}/${pair.slug}`);
    }
  });
}

test('the guard is not empty: each paid amount of the decision is found in the ten-tool comparison, in both languages, and some pair carries ours too', () => {
  for (const lang of ['pl', 'en'] as const) {
    const hits = ourPrices(linesOf(read(lang, A11.slug), cutsOf(A11, lang)));
    for (const amount of PAID) assert.ok(hits.some((h) => h.text.replace(/\D/g, '') === String(amount)), `${lang}/${A11.slug}: the price ${amount} is not found`);
    const total = articles(lang).reduce((n, p) => n + ourPrices(linesOf(read(lang, p.slug), cutsOf(p, lang))).length, 0);
    assert.ok(total > hits.length, `${lang}: no pair names our prices (a guard that reads only A11)`);
  }
});

test('the list of the guard is the list of the files: A11 plus every pair of the language, and each pair is read in the language it exists in', () => {
  assert.equal(articles('pl').length, 1 + COMPARISON_PAIRS.filter((p) => p.hasPl).length);
  assert.equal(articles('en').length, 1 + COMPARISON_PAIRS.filter((p) => p.hasEn).length);
  for (const lang of ['pl', 'en'] as const) for (const p of articles(lang)) assert.ok(read(lang, p.slug).length > 1000, `${lang}/${p.slug} is read`);
});

test('every quoted vendor price stands in the source of its language between quotation marks, and holds a number of ours (a stale entry is red)', () => {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const entries = COMPARISON_PAIRS.flatMap((p) => (p.quotedVendorPrices ?? []).map((q) => ({ p, q })));
  assert.ok(entries.length > 0, 'meetergo carries its quoted prices');
  for (const { p, q } of entries) {
    assert.ok(p[q.lang === 'en' ? 'hasEn' : 'hasPl'], `${p.slug}: a quoted price for a language the pair does not have (${q.lang})`);
    assert.match(read(q.lang, p.slug), new RegExp(`["„“]${escape(q.words)}["”“]`), `${p.slug} (${q.lang}): «${q.words}» is not a quote of the source`);
    assert.ok(ourPrices(linesOf(q.words)).length > 0, `${p.slug} (${q.lang}): «${q.words}» holds no number of ours, so it needs no entry`);
  }
});

// ── what counts as our price (the finder, on strings) ───────────────────────────────────────────────────────────────────────────

test('the finder reads our price in every written form and refuses a vendor figure', () => {
  const found = (s: string): string[] => ourPrices(linesOf(s)).map((h) => h.text.replace(/\s/g, ''));
  assert.deepEqual(found('Starter 149 € netto, Pro 369 € netto i Enterprise 1099 € netto'), ['149€', '369€', '1099€']);
  assert.deepEqual(found('Enterprise 1 099 € netto'), ['1099€']);
  assert.deepEqual(found('Starter 149\u00a0€ netto, Pro 369&nbsp;€ netto'), ['149€', '369€'], 'a no-break space is a space');
  assert.deepEqual(found('Starter €149/mo, Pro €369/mo, Enterprise €1,099/mo'), ['€149', '€369', '€1,099']);
  assert.deepEqual(found('Starter 149 EUR'), ['149EUR']);
  assert.deepEqual(found('Free Pilot 0 €, Free Pilot €0'), [], 'the free plan is not a paid amount');
  assert.deepEqual(found('Essentials $149, Max $299; Enterprise $1,099'), [], 'a dollar figure is a vendor\'s');
  assert.deepEqual(found('Suite €149,50 a month; 2149 € ; 0,149 €; 1499 €'), [], 'another amount that contains ours is not ours');
});

// ── the class, by mutants of the real texts (in memory only: the files of src/assets/content/blog are never written) ────────────────────

/** Every price of ours in a source, each mutated on its own: `mutate(line, hit)` returns the new line. Each mutant must be red on exactly that line. */
function mutantsEverywhere(lang: Lang, mutate: (line: string, hit: Hit) => string, what: string): number {
  let n = 0;
  for (const pair of articles(lang)) {
    const lines = linesOf(read(lang, pair.slug), cutsOf(pair, lang));
    for (const h of ourPrices(lines)) {
      const mutated = lines.map((l, i) => (i === h.line - 1 ? mutate(l, h) : l));
      const found = findings(lang, mutated).filter((f) => f.startsWith(`line ${h.line}:`));
      assert.ok(found.length > 0, `${lang}/${pair.slug} line ${h.line}: the mutant «${what}» on «${h.text}» is green`);
      n++;
    }
  }
  return n;
}
const after = (line: string, h: Hit, replacement: (rest: string) => string): string => line.slice(0, h.end) + replacement(line.slice(h.end));

test('Polish mutants: the label lost, replaced by another label, or joined by one — each is red on every price of ours in every Polish article', () => {
  const lost = mutantsEverywhere('pl', (l, h) => after(l, h, (r) => r.replace(/^\s*netto\b/i, '')), '«149 € netto» → «149 €»');
  assert.ok(lost > 0);
  mutantsEverywhere('pl', (l, h) => after(l, h, (r) => r.replace(/^\s*netto\b/i, ' bez VAT')), '«149 € netto» → «149 € bez VAT»');
  mutantsEverywhere('pl', (l, h) => after(l, h, (r) => r.replace(/^\s*netto\b/i, ' + 23 % VAT')), '«149 € netto» → «149 € + 23 % VAT»');
  mutantsEverywhere('pl', (l, h) => after(l, h, (r) => r.replace(/^\s*netto\b/i, ' brutto')), '«149 € netto» → «149 € brutto»');
  mutantsEverywhere('pl', (l, h) => after(l, h, (r) => r.replace(/^\s*netto\b/i, ' netto, bez VAT')), '«149 € netto» → «149 € netto, bez VAT»');
  mutantsEverywhere('pl', (l, h) => after(l, h, (r) => r.replace(/^\s*netto\b/i, ' netto (23 %)')), '«149 € netto» → «149 € netto (23 %)»');
  mutantsEverywhere('pl', (l, h) => `${l.slice(0, h.start)}bez VAT ${l.slice(h.start)}`, '«bez VAT» before the price');
});

test('English mutants: any label put beside a price of ours is red on every price of ours in every English article', () => {
  const first = mutantsEverywhere('en', (l, h) => after(l, h, (r) => ` excl. VAT${r}`), '«€149 excl. VAT»');
  assert.ok(first > 0);
  mutantsEverywhere('en', (l, h) => after(l, h, (r) => ` netto${r}`), '«€149 netto»');
  mutantsEverywhere('en', (l, h) => after(l, h, (r) => ` (net)${r}`), '«€149 (net)»');
  mutantsEverywhere('en', (l, h) => after(l, h, (r) => ` incl. VAT${r}`), '«€149 incl. VAT»');
  mutantsEverywhere('en', (l, h) => after(l, h, (r) => ` + tax${r}`), '«€149 + tax»');
  mutantsEverywhere('en', (l, h) => `${l.slice(0, h.start)}net ${l.slice(h.start)}`, '«net €149»');
  mutantsEverywhere('en', (l, h) => `${l.slice(0, h.start)}gross ${l.slice(h.start)}`, '«gross €149»');
});

test('greens: a vendor\'s dollar figure with its own tax words, the vendor\'s own quote listed in the entry, and a Free Pilot price without a label stay green', () => {
  assert.deepEqual(check('pl', 'Plan Essentials $149 przy płatności rocznej, „exclusive of sales tax”; Max $299.'), []);
  assert.deepEqual(check('en', 'Essentials $149 a year, "exclusive of sales tax"; Max $299 excluding taxes.'), []);
  assert.deepEqual(check('pl', 'Plan bezpłatny: Free Pilot 0 €, do 50 zgłoszeń; Free Pilot €0.'), []);
  assert.deepEqual(check('en', 'Free Pilot €0, up to 50 booking requests.'), []);
  assert.deepEqual(check('pl', 'Starter 149 € netto, Pro 369 € netto, Enterprise 1099 € netto; Enterprise 1 099 € netto.'), []);
  assert.deepEqual(check('en', 'Starter €149/mo, Pro €369/mo, Enterprise €1,099/mo; they were €39, €149 and €399.'), []);
  // the meetergo quote: red without the entry (its €149 reads as ours and has no «netto»), green with it; our price beside the quote stays under the rule
  const quote = 'FAQ pisze: „€79 and €149 a month in the first year, then €99 and €179”; Starter 149 € netto.';
  const words = '€79 and €149 a month in the first year, then €99 and €179';
  assert.notDeepEqual(check('pl', quote), []);
  assert.deepEqual(check('pl', quote, [words]), []);
  assert.notDeepEqual(check('pl', quote.replace('149 € netto', '149 €'), [words]), [], 'the cut does not cover our own price');
  assert.notDeepEqual(check('pl', quote.replace('149 € netto', '149 € bez VAT'), [words]), []);
  assert.notDeepEqual(check('en', 'The FAQ gives "€79 and €149 a month"; Starter €149 excl. VAT.', ['€79 and €149 a month']), [], 'the cut does not cover our own price');
});

test('a Polish price in the English form or with the label before it is still a price of ours: «€149 netto» is held, «netto 149 €» is red', () => {
  assert.deepEqual(check('pl', 'Starter €149 netto.'), []);
  assert.notDeepEqual(check('pl', 'Starter netto 149 €.'), []);
  assert.notDeepEqual(check('pl', 'Starter 149 € za miesiąc.'), []);
});

// TYL phase 3 (locale judges' best_practice_gap, 26.11): the notation of SUMS in the Polish articles. Nothing read the Polish prose for it, so the English order («€99», «$59»), the English thousands comma («$7,997») and an ordinary space
// before the sign (the sign torn off the number at the end of a line) came back with every wave. The rules are in src/app/lib/pl-notation.ts; a vendor's own words between quotation marks are not read.
import { plNotationIssues, plProse } from './pl-notation';

test('the Polish articles keep the Polish notation of sums outside quotation marks: the sign after the number with U+00A0, no «€99», no «$59», no «$7,997»', () => {
  for (const pair of articles('pl')) assert.deepEqual(plNotationIssues(read('pl', pair.slug)), [], `${pair.slug} (pl)`);
});

test('mutants of the notation guard: each class of the English or torn notation put into the real Polish prose of every article is red, and the same words between quotation marks stay green', () => {
  const MUTANTS: ReadonlyArray<readonly [string, string]> = [
    ['an ordinary space before the euro sign', 'Plan kosztuje 149 € netto.'],
    ['an ordinary space before USD', 'Solo kosztuje 29 USD miesięcznie.'],
    ['the euro sign before the number', 'Suite kosztuje €99 miesięcznie.'],
    ['the dollar sign before the number', 'Basic kosztuje $59 miesięcznie.'],
    ['an English thousands comma', 'Enterprise od 7,997 USD miesięcznie.'],
    ['a sign torn from its decimals', 'Suite kosztuje 49\u00a0€,50 miesięcznie.'],
    // CR-8 (code-review, 26.11): the English order with a space, the code before the number, the English decimal point
    ['the euro sign, a space and the number', 'Suite kosztuje € 99 miesięcznie.'],
    ['the euro sign, a no-break space and the number', 'Suite kosztuje €\u00a099 miesięcznie.'],
    ['the dollar sign, a space and the number', 'Basic kosztuje $ 59 miesięcznie.'],
    ['USD before the number', 'Basic kosztuje USD 59 miesięcznie.'],
    ['EUR before the number', 'Suite kosztuje EUR 99 miesięcznie.'],
    ['USD, a no-break space and the number', 'Basic kosztuje USD\u00a059 miesięcznie.'],
    ['an English decimal point, the sign after', 'Suite kosztuje 49.50\u00a0€ miesięcznie.'],
    ['an English decimal point, a code after', 'Basic kosztuje 29.99\u00a0USD miesięcznie.'],
    ['an English decimal point of three digits, the sign after', 'Wiadomość kosztuje 0.006\u00a0USD.'],
    ['an English thousands comma after a one-digit group', 'Enterprise od 1,099\u00a0€ miesięcznie.'],
    ['an English thousands comma of two groups', 'Roczny obrót 12,345,678\u00a0USD.'],
  ];
  for (const pair of articles('pl')) {
    const real = read('pl', pair.slug);
    assert.deepEqual(plNotationIssues(real), [], `${pair.slug}: the real text is green before the mutant`);
    for (const [what, sentence] of MUTANTS) {
      assert.ok(plNotationIssues(`${real}\n\n${sentence}\n`).length >= 1, `${pair.slug}: «${what}» is not caught`);
      // the same sentence, as the words of a vendor between Polish quotation marks, is not read
      const quoted = `„${sentence.slice(0, -1)}”`;
      assert.deepEqual(plNotationIssues(`${real}\n\n${quoted}\n`), [], `${pair.slug}: «${what}» between quotation marks is a vendor's quote and stays green`);
    }
  }
  // CR-8: a Polish DECIMAL with three digits is no thousands comma, and the codes of currencies stand after the number without a fault; none of these is red
  for (const legal of ['Wywołanie kosztuje 0,006\u00a0USD za wiadomość.', 'Opłata wynosi 0,125\u00a0€.', 'Stawka 0,500\u00a0EUR za godzinę.', 'Plan Pro kosztuje 369\u00a0€ netto.', 'Ceny w USD za miesiąc, odczyt 25.11.2026, bez podatków.',
    'Ceny: EUR za miesiąc (stan na 25.11.2026), jednostka – zgłoszenia rezerwacji.', 'Enterprise 1\u00a0099\u00a0€ netto.', 'Free Pilot 0\u00a0€.', 'Od 25.11.2026 do 26.11.2026.', 'Wersja 2.0 z 12.2026.'])
    assert.deepEqual(plNotationIssues(legal), [], `a legal Polish notation is red: ${legal}`);
  // a cell of a table is a line of its own: the mutant inside a tag-wrapped cell is caught too
  assert.ok(plNotationIssues('<td>Pro 369 € netto</td>').length >= 1, 'a table cell');
  assert.deepEqual(plNotationIssues('<td>Pro 369 € netto</td>'), [], 'the correct cell');
  assert.equal(plProse('a „b” c').includes('b'), false, 'the quotation is cut out of the prose');
});
