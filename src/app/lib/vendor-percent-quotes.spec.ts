import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { marked } from 'marked';
import { PERCENT_FIGURE, withoutVendorPercents } from '../../../e2e/claims-dictionary';
import { COMPARISON_PAIRS, EN_PAIRS, type ComparisonPair } from '../../../e2e/comparison-pairs';

// The rule «no percentage that we have not measured» of the English articles (e2e/blog-articles.spec.ts L9(ж), PERCENT_FIGURE) reads the page through withoutVendorPercents: the vendor's own quoted figures of
// the pair's page (`quotedPercents` of its entry in e2e/comparison-pairs.ts: «"Save 20%"») are cut out and nothing around them is. The mechanism is held
// here, in the commit tier (`npm test`), because the L9(ж) spec reads dist/ and runs at the batch round: a fixture pair of its own, every real entry of the list (the same mutants, generated from its data),
// the real English texts of the pairs, and the seam (the reader of L9(ж) calls the function).

const FIXTURE: readonly ComparisonPair[] = [
  {
    slug: 'typelessity-vs-fixture', vendor: 'Fixture', vendorPattern: 'fixture', hasEn: true, hasPl: false,
    quotedPercents: [
      { lang: 'en', words: 'Save 15%' },
      { lang: 'en', words: '48 % günstiger', gloss: '48 % lower' },
      { lang: 'en', words: 'je nach Umsatz zwischen 0,10 % und 2,20 %', gloss: 'depending on revenue, between 0.10 % and 2.20 %' },
    ],
  },
  { slug: 'typelessity-vs-other', vendor: 'Other', vendorPattern: 'other', hasEn: true, hasPl: false },
];
const OTHER_PAGES = ['typelessity-vs-other', 'best-ai-booking-widgets-2026', 'typelessity-vs-fixture-2', 'pl', ''];
const hit = (text: string): boolean => PERCENT_FIGURE.test(text);
const figureOf = (words: string): string => `${/(\d+) ?%/.exec(words)?.[1] ?? '7'} %`;

type Entry = NonNullable<ComparisonPair['quotedPercents']>[number];
const entriesOf = (pairs: readonly ComparisonPair[]): Array<{ p: ComparisonPair; q: Entry }> => pairs.flatMap((p) => (p.quotedPercents ?? []).map((q) => ({ p, q })));

test('a vendor quote with a percent sign passes on the page of its pair in every form a page prints it, with and without its gloss (fixture and every real entry)', () => {
  const all = entriesOf([...FIXTURE, ...COMPARISON_PAIRS]);
  assert.ok(all.length >= 3 + 3, 'the fixture and the three vendor quotes of the list (Housecall Pro 2, Acuity Scheduling 1) are checked (a check of nothing proves nothing)');
  for (const { p, q } of all) {
    const glossed = q.gloss === undefined ? `"${q.words}"` : `"${q.words}" (${q.gloss})`;
    for (const form of [
      `The table says ${glossed}, checked 2026-11-25.`,
      `<td>${glossed}</td><td>listed</td>`,
      `The table says ${glossed.replace(/"/g, '&quot;')} on the plan card.`,
      `The table says ${glossed.replace(/"([^"]*)"/, '“$1”')} on the plan card.`,
      `The table says "${q.words}" and nothing else.`,
      `A line  of text:\n${glossed}\n`,
    ]) assert.equal(hit(withoutVendorPercents(form, p.slug, [...FIXTURE, ...COMPARISON_PAIRS])), false, `${p.slug}: «${form}» is counted`);
  }
});

test('the same figures are counted: with no marks, the gloss alone, a longer gloss, a longer or a changed quote, our own claim after the quote, and a quote of another page (mutants of every entry)', () => {
  const pairs = [...FIXTURE, ...COMPARISON_PAIRS];
  for (const { p, q } of entriesOf(pairs)) {
    const cut = (text: string, slug = p.slug): string => withoutVendorPercents(text, slug, pairs);
    const fig = figureOf(q.words);
    const quote = `"${q.words}"`;
    const glossed = q.gloss === undefined ? quote : `${quote} (${q.gloss})`;
    // the words with no marks (the gloss after them is not cut either)
    assert.ok(hit(cut(`The table says ${q.words}${q.gloss === undefined ? '' : ` (${q.gloss})`}.`)), `${p.slug}: «${q.words}» with no marks is not counted`);
    assert.ok(hit(cut(`The table says "${q.words} on the plan card.`)), `${p.slug}: «${q.words}» with no closing mark is not counted`);
    assert.ok(hit(cut(`The table says ${q.words}" on the plan card.`)), `${p.slug}: «${q.words}» with no opening mark is not counted`);
    // our own claim, in the sentence after the quote and in the brackets that hold the place of the gloss
    assert.ok(hit(cut(`The table says ${glossed}. Typelessity saves ${fig}.`)), `${p.slug}: the quote and «Typelessity saves ${fig}» is not counted`);
    assert.ok(hit(cut(`The table says ${quote} (Typelessity saves ${fig}).`)), `${p.slug}: the quote and a gloss that is our claim is not counted`);
    assert.ok(hit(cut(`The table says ${quote}; Typelessity saves ${fig} too.`)), `${p.slug}: the quote and a claim after «;» is not counted`);
    // a longer quote, a quote inside a longer one, a changed figure
    assert.ok(hit(cut(`The table says "${q.words} and more" on the plan card.`)), `${p.slug}: a longer quote is not counted`);
    assert.ok(hit(cut(`The table says "Typelessity: ${q.words}" on the plan card.`)), `${p.slug}: the words inside a longer quote are not counted`);
    assert.ok(hit(cut(`The table says "${q.words.replace(/\d+ ?%/, '99 %')}" on the plan card.`)), `${p.slug}: a quote with a changed figure is not counted`);
    // the gloss alone, before the quote, after another quote, longer
    if (q.gloss !== undefined) {
      assert.ok(hit(cut(`The table says (${q.gloss}).`)), `${p.slug}: the gloss alone is not counted`);
      assert.ok(hit(cut(`The table says (${q.gloss}) ${quote}.`)), `${p.slug}: the gloss before the quote is not counted`);
      assert.ok(hit(cut(`The table says "listed" (${q.gloss}).`)), `${p.slug}: the gloss after another quote is not counted`);
      assert.ok(hit(cut(`The table says ${quote} (${q.gloss} and more).`)), `${p.slug}: a longer gloss is not counted`);
      assert.ok(hit(cut(`The table says ${quote} (${q.gloss}) and ${q.gloss}.`)), `${p.slug}: the gloss again with no quote is not counted`);
    }
    // another page: the same quote on another article, on the hub, with an empty slug
    const pairSlugs = pairs.map((x) => x.slug).filter((s) => s !== p.slug);
    for (const slug of [...OTHER_PAGES, ...pairSlugs]) assert.ok(hit(cut(`The table says ${glossed}.`, slug)), `${p.slug}: the quote on the page «${slug}» is not counted`);
  }
});

test('only the figure of the rule is cut: the text around a quote is returned as it was, and a text with no quote is returned whole', () => {
  const p = FIXTURE[0];
  assert.equal(withoutVendorPercents('A text with Princeton and no figure.', p.slug, FIXTURE), 'A text with Princeton and no figure.');
  assert.equal(withoutVendorPercents('We cut 12% of the cost.', p.slug, FIXTURE), 'We cut 12% of the cost.', 'a figure of ours on the page of the pair is not cut');
  assert.equal(withoutVendorPercents('A switch labeled "Save 15%" on the page.', p.slug, FIXTURE), 'A switch labeled   on the page.');
  assert.equal(withoutVendorPercents('A switch labeled "Save 15%" on the page.', 'typelessity-vs-other', FIXTURE), 'A switch labeled "Save 15%" on the page.', 'the page of another pair is returned whole');
});

// The real English texts, as the L9(ж) reader sees them (the body as marked prints it, tags dropped, entities read, white space collapsed).
const decode = (s: string): string =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const textOf = (slug: string): string => {
  const { content } = matter(readFileSync(new URL(`../../assets/content/blog/${slug}.mdx`, import.meta.url), 'utf8'));
  const html = String(marked.parse(content));
  return decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
};
const hitsOf = (text: string): number => (text.match(new RegExp(PERCENT_FIGURE.source, 'g')) ?? []).length;

test('the real English text of every pair holds no percentage once the pair\'s own vendor quotes are cut out, and every entry cuts at least one real figure', () => {
  for (const p of EN_PAIRS) {
    const text = textOf(p.slug);
    assert.equal(hitsOf(withoutVendorPercents(text, p.slug)), 0, `${p.slug}: a percentage is left in the text after the cut`);
    if ((p.quotedPercents ?? []).length === 0) assert.equal(hitsOf(text), 0, `${p.slug}: the text holds a percentage and the entry lists no quote`);
    else assert.ok(hitsOf(text) > 0, `${p.slug}: the entry lists quotes and the text holds no percentage (a stale entry)`);
    // every entry is needed: with one of them taken out, a figure is left
    for (const q of p.quotedPercents ?? []) {
      const without: ComparisonPair = { ...p, quotedPercents: (p.quotedPercents ?? []).filter((x) => x !== q) };
      assert.ok(hitsOf(withoutVendorPercents(text, p.slug, [without])) > 0, `${p.slug}: the entry «${q.words}» cuts no figure of the text (a stale entry)`);
    }
    // with the quotes of the pair on another page, the page keeps its figures
    if ((p.quotedPercents ?? []).length > 0) assert.ok(hitsOf(withoutVendorPercents(text, 'typelessity-vs-other')) > 0, `${p.slug}: the cut works on the page of another article`);
  }
});

// R68 p.2: the reader of L9(ж) reads the English page through the cut, and only for the rule PERCENT_FIGURE; a reader that does not is a vendor's quote counted as our percentage at the round.
test('the L9(ж) reader of the built articles reads the percentage rule through withoutVendorPercents(text, slug)', () => {
  const spec = readFileSync(new URL('../../../e2e/blog-articles.spec.ts', import.meta.url), 'utf8');
  assert.match(spec, /const BANNED: readonly RegExp\[\] = \[PERCENT_FIGURE, /, 'the percentage rule is the shared PERCENT_FIGURE');
  assert.match(spec, /re\.test\(re === PERCENT_FIGURE \? withoutVendorPercents\(t, slug\) : t\)/, 'the percentage rule is read through the cut, every other rule in full');
});
