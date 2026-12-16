import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { BLOG_POSTS } from '../src/app/lib/blog-manifest.generated';
import { BLOG_POSTS_PL } from '../src/app/lib/blog-manifest.pl.generated';

// TYL-MEETERGO-BF-OVER (Q1215-1, 2026-12-15): meetergo's Black Friday offer ended on 14 December 2026 («Black Friday is over» on its page), and its pricing page no longer shows the offer card
// or the price €49.50. Four sources quoted that offer: the English and the Polish pair article «meetergo Mira» and the English and the Polish summary article. Two rules, on the SOURCES (the four mdx files, as written)
// and on the two generated manifests that carry the same bodies:
//   K1 the price of the offer (49,50 / 49.50) stands nowhere in the text of an article; it lives only in the line of a «What changed» note, as history (the English files), and nowhere in the Polish ones (they carry no notes);
//   K2 nothing in the text still describes the offer as running or as open to a reader: its end date as a future («ends on 14 December», «do 14 grudnia», «po 14.12»), the card line «Black Friday price»,
//      the two-figures remark («the pages disagree», «differs between pages», «dwie różne liczby»), the figures of the offer page («1,188», «2,148») and a link to the offer page (/en/black-friday).
// A «What changed» note (a line that starts `> **Updated`) is history and is outside both rules. «Premium Solo €49,90» is a different figure: the finder reads 49[.,]50 only.
// Mutants (card TYL-MEETERGO-BF-OVER §5): `LANDING_BLOG_DIR` points the mdx reads at a mutated copy of src/assets/content/blog.

const BLOG_DIR = process.env['LANDING_BLOG_DIR'] ?? new URL('../src/assets/content/blog/', import.meta.url).pathname;
const read = (file: string): string => readFileSync(join(BLOG_DIR, file), 'utf8');
const SLUG_MIRA = 'typelessity-vs-meetergo-mira';
const SLUG_HUB = 'best-ai-booking-widgets-2026';
const FIRST_DAY = '2026-12-15';

const K1 = /49[.,]50/;
const K2: readonly RegExp[] = [
  /1,188/, /2,148/, /Black Friday price/, /nds on 14 December/, /do 14 grudnia/, /po 14\.12/, /pages disagree/, /differs between pages/, /dwie różne/, /dwie liczby/, /meetergo\.com\/en\/black-friday/,
];
const isNote = (line: string): boolean => /^> \*\*Updated /.test(line);

/** Every place in `text` that says the offer is still there: «line N: <rule> <fragment>». Lines of a «What changed» note are history and are skipped. */
function offerProblems(text: string): string[] {
  const out: string[] = [];
  text.split('\n').forEach((line, i) => {
    if (isNote(line)) return;
    if (K1.test(line)) out.push(`line ${i + 1}: K1 ${line.match(K1)![0]}`);
    for (const k of K2) if (k.test(line)) out.push(`line ${i + 1}: K2 ${line.match(k)![0]}`);
  });
  return out;
}

const SOURCES: ReadonlyArray<{ name: string; text: () => string }> = [
  { name: `${SLUG_MIRA}.mdx`, text: () => read(`${SLUG_MIRA}.mdx`) },
  { name: `pl/${SLUG_MIRA}.mdx`, text: () => read(`pl/${SLUG_MIRA}.mdx`) },
  { name: `${SLUG_HUB}.mdx`, text: () => read(`${SLUG_HUB}.mdx`) },
  { name: `pl/${SLUG_HUB}.mdx`, text: () => read(`pl/${SLUG_HUB}.mdx`) },
  ...[SLUG_MIRA, SLUG_HUB].map((slug) => ({ name: `blog-manifest.generated.ts ${slug}`, text: () => BLOG_POSTS.find((p) => p.slug === slug)!.body })),
  ...[SLUG_MIRA, SLUG_HUB].map((slug) => ({ name: `blog-manifest.pl.generated.ts ${slug}`, text: () => BLOG_POSTS_PL.find((p) => p.slug === slug)!.body })),
];

test('K1 and K2: the four articles and their two manifests no longer describe meetergo\'s Black Friday offer as running (the price €49.50 and the end date stand only in a «What changed» note)', () => {
  const bad = SOURCES.flatMap((s) => offerProblems(s.text()).map((p) => `${s.name}: ${p}`));
  assert.deepEqual(bad, []);
});

// Round fix-list D (ad-law M1): €79 is meetergo's first-year price of Suite ON YEARLY BILLING; without the condition a reader takes it for a month-to-month price.
const FIRST_YEAR = /€79(?![\d.,])|(?<![\d.,])79\s€/;
const YEARLY = /yearly billing|billed yearly|rozliczeniu rocznym|płatności rocznej/;
/** A line (a paragraph or a table row) is judged by its first sentence that prints €79: «yearly billing» said of something else further on does not count. */
const noBilling = (text: string): string[] => text.split('\n').flatMap((line, i) => {
  const first = line.split(/(?<=[.?!])\s+(?=[\p{Lu}*„"<])/u).find((sentence) => FIRST_YEAR.test(sentence));
  return !isNote(line) && first !== undefined && !YEARLY.test(first) ? [`line ${i + 1}`] : [];
});

test('M1: every paragraph and table row of the four articles and their manifests that prints meetergo\'s €79 says it is a price on yearly billing', () => {
  const bad = SOURCES.flatMap((s) => noBilling(s.text()).map((p) => `${s.name}: ${p}`));
  assert.deepEqual(bad, []);
  for (const s of SOURCES) assert.match(s.text(), FIRST_YEAR, `${s.name}: no €79 found, the rule reads nothing`);
  assert.notDeepEqual(noBilling('Suite: w pierwszym roku 79 € (odczyt 15.12.2026).'), [], 'the finder stays green on a bare Polish price');
  assert.deepEqual(noBilling('Suite €79 in the first year, billed yearly.'), [], 'a price with its condition');
  assert.notDeepEqual(noBilling('Suite is €79 in the first year. The offer was for a plan on yearly billing.'), [], 'the words of another sentence');
});

test('the English files keep the end of the offer as history: a «What changed» note of the day of the fix says the offer is over, and updatedAt of all four files is not older than that day', () => {
  for (const file of [`${SLUG_MIRA}.mdx`, `${SLUG_HUB}.mdx`]) {
    const note = read(file).split('\n').find((l) => new RegExp(`^> \\*\\*Updated ${FIRST_DAY} — what changed:`).test(l));
    assert.ok(note, `${file}: no «What changed» note of ${FIRST_DAY}`);
    assert.match(note!, /Black Friday is over/, `${file}: the note does not say that the offer is over`);
  }
  for (const file of [`${SLUG_MIRA}.mdx`, `pl/${SLUG_MIRA}.mdx`, `${SLUG_HUB}.mdx`, `pl/${SLUG_HUB}.mdx`]) {
    const updatedAt = String(matter(read(file)).data['updatedAt']);
    assert.ok(updatedAt >= FIRST_DAY, `${file}: updatedAt ${updatedAt} is older than ${FIRST_DAY}`);
  }
});

test('the two quotes of meetergo\'s pricing FAQ that hold a number like ours stay (price-labels.spec.ts cuts them out of the finder of our prices): EN «€79 and €149 a month», PL the whole sentence', () => {
  assert.ok(read(`${SLUG_MIRA}.mdx`).includes('"€79 and €149 a month"'), 'EN quote');
  assert.ok(read(`pl/${SLUG_MIRA}.mdx`).includes('„€79 and €149 a month in the first year, then €99 and €179”'), 'PL quote');
});

test('self-check of the finder: red on the offer price in English and in Polish and on each end-date form, green on a «What changed» note and on Premium Solo €49,90', () => {
  for (const [name, line] of [
    ['EN price in the text', 'The offer card shows Suite at €49.50, with €99 struck through.'],
    ['PL price in the text, comma', 'Karta Suite pokazuje 49,50 € (przekreślone 99 €).'],
    ['EN end date as a future', "meetergo's offer ends on 14 December, so recheck it before you decide."],
    ['PL end date as a future', 'akcja Black Friday do 14 grudnia (cennik)'],
    ['PL «after 14.12»', '- jak ceny wyglądają po 14.12.2026 (meetergo).'],
    ['EN two-figures remark', 'the year-one price differs between pages'],
    ['PL two-figures remark', 'dlaczego pierwszy rok to dwie różne liczby?'],
    ['EN figures of the offer page', 'Suite €1,188 and Premium €2,148 a year'],
    ['link to the offer page', '[Black Friday page](https://meetergo.com/en/black-friday)'],
  ] as const) assert.notDeepEqual(offerProblems(line), [], `the finder stays green on: ${name}`);
  assert.deepEqual(offerProblems('> **Updated 2026-12-15 — what changed:** the offer card with €49.50 is gone; the offer ended on 14 December.'), [], 'a note is history');
  assert.deepEqual(offerProblems('Premium Solo dla 1 osoby po pierwszym roku 49,90 € miesięcznie.'), [], 'Premium Solo 49,90 is another figure');
});
