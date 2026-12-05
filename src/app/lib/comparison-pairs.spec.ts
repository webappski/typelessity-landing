import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { vendorQuote } from '../../../e2e/claims-dictionary';
import {
  ANY_VENDOR, BASE_EN_ARTICLES, BASE_PL_ARTICLES, COMPARISON_PAIRS, EN_ARTICLE_COUNT, EN_PAIRS, PL_ARTICLE_COUNT, PL_PAIRS, foreignVendors, plainOfMdx,
} from '../../../e2e/comparison-pairs';

// The list of the comparison-pair articles (e2e/comparison-pairs.ts) is what the other guards count from. This spec holds the list against the files and against itself, in the commit tier
// (`npm test`), so a pair that is copied into the repo without its entry, an entry without its file, or a title that moved in one place only is red before anything is built.

const EN_DIR = new URL('../../assets/content/blog/', import.meta.url);
const PL_DIR = new URL('pl/', EN_DIR);
const slugsOf = (dir: URL): string[] => readdirSync(dir).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/\.mdx$/, '')).sort();
const source = (dir: URL, slug: string): string => readFileSync(new URL(`${slug}.mdx`, dir), 'utf8');

test('the list names each pair once, in at least one language, and the files on disk are the base plus the pairs of the language', () => {
  const slugs = COMPARISON_PAIRS.map((p) => p.slug);
  assert.deepEqual([...new Set(slugs)], slugs, 'a slug is listed twice');
  for (const p of COMPARISON_PAIRS) assert.ok(p.hasEn || p.hasPl, `${p.slug} exists in no language`);
  assert.equal(slugsOf(EN_DIR).length, EN_ARTICLE_COUNT, `English files: ${BASE_EN_ARTICLES} base + ${EN_PAIRS.length} pairs`);
  assert.equal(slugsOf(PL_DIR).length, PL_ARTICLE_COUNT, `Polish files: ${BASE_PL_ARTICLES} base + ${PL_PAIRS.length} pairs`);
});

test('every entry has the files it says, and every typelessity-vs-… file on disk has its entry (a pair copied in without its line is red)', () => {
  const en = slugsOf(EN_DIR);
  const pl = slugsOf(PL_DIR);
  for (const p of COMPARISON_PAIRS) {
    assert.equal(en.includes(p.slug), p.hasEn, `${p.slug}: hasEn is ${p.hasEn}, the English file ${en.includes(p.slug) ? 'exists' : 'is missing'}`);
    assert.equal(pl.includes(p.slug), p.hasPl, `${p.slug}: hasPl is ${p.hasPl}, the Polish file ${pl.includes(p.slug) ? 'exists' : 'is missing'}`);
  }
  const listed = new Set(COMPARISON_PAIRS.map((p) => p.slug));
  assert.deepEqual([...en, ...pl].filter((s) => s.startsWith('typelessity-vs-') && !listed.has(s)), [], 'a pair file has no entry in e2e/comparison-pairs.ts');
});

test('the title and the description of an English entry are those of its file, character for character', () => {
  for (const p of EN_PAIRS) {
    assert.ok(p.title && p.description, `${p.slug}: an English entry carries its title and description`);
    const fm = matter(source(EN_DIR, p.slug)).data as { title?: unknown; description?: unknown };
    assert.equal(fm.title, p.title, `${p.slug}: the title of the file is not the one of the list`);
    assert.equal(fm.description, p.description, `${p.slug}: the description of the file is not the one of the list`);
  }
});

test('the vendor of an entry is named by its pattern and by the title, is a vendor every list of names knows, and each quoted list stands in the source exactly', () => {
  for (const p of COMPARISON_PAIRS) {
    assert.match(p.vendor, new RegExp(p.vendorPattern, 'i'), `${p.slug}: the pattern does not find the vendor`);
    assert.match(p.vendor, ANY_VENDOR, `${p.slug}: ${p.vendor} is missing in ANY_VENDOR of e2e/comparison-pairs.ts`);
    if (p.hasEn) {
      assert.ok(p.title!.includes(p.vendor), `${p.slug}: the title does not name ${p.vendor}`);
      for (const quoted of p.quotedVendorLists ?? []) assert.ok(source(EN_DIR, p.slug).includes(quoted), `${p.slug}: the quoted list «${quoted}» is not in the source (a stale entry)`);
    } else assert.deepEqual(p.quotedVendorLists ?? [], [], `${p.slug}: a quoted list for a pair with no English text`);
  }
});

// The vendor's words that name a model of GPT (quotedModelNames) are cut out of the guard «no page names a model of today» (e2e/model-and-support-claims.spec.ts) with vendorQuote: the entry is
// held against the source of its language here, in the commit tier, so a quote that is reworded, loses its marks, or moves to another language is red before the build.
test('each vendor quote that names a model stands in the source of its language between quotation marks, and the same words without marks are not a quote', () => {
  const quotes = COMPARISON_PAIRS.flatMap((p) => (p.quotedModelNames ?? []).map((q) => ({ p, q })));
  // Velaro's quote left with its pricing page (404 on 2026-12-05): the list below is the whole set, so a check of nothing is still impossible.
  assert.deepEqual(quotes.map(({ p, q }) => `${p.slug}:${q.lang}`), ['typelessity-vs-sitespeakai:pl']);
  for (const { p, q } of quotes) {
    assert.ok(q.lang === 'en' ? p.hasEn : p.hasPl, `${p.slug}: a model quote for a language the pair has no text in`);
    const text = source(q.lang === 'en' ? EN_DIR : PL_DIR, p.slug);
    assert.ok(text.search(vendorQuote(q.words)) >= 0, `${p.slug} (${q.lang}): «${q.words}» is not in the source between quotation marks (a stale entry)`);
    assert.equal(text.replace(/["„”“]/g, '').search(vendorQuote(q.words)), -1, `${p.slug} (${q.lang}): the same words with no marks are taken for a quote`);
    assert.ok(text.includes(q.words), `${p.slug} (${q.lang}): the words are not in the source at all`);
  }
});

// The vendor's quoted figures with a percent sign (quotedPercents) are cut out of the rule «no percentage that we have not measured» (L9(ж)) with vendorQuote: each stands in the English source between
// quotation marks, its gloss in round brackets stands directly after it, and the same words with no marks, or the gloss alone, are not cut. A stale or reworded entry is red here, before the build.
test('each vendor quote with a percent sign stands in the English source between quotation marks with its gloss right after it, and the same words without marks (or the gloss alone) are not cut', () => {
  const quotes = COMPARISON_PAIRS.flatMap((p) => (p.quotedPercents ?? []).map((q) => ({ p, q })));
  assert.ok(quotes.length >= 3, 'the three vendor quotes of the list (Housecall Pro 2, Acuity Scheduling 1) are listed (a check of nothing proves nothing)');
  for (const { p, q } of quotes) {
    assert.ok(p.hasEn, `${p.slug}: a percent quote for a pair with no English text`);
    const text = source(EN_DIR, p.slug);
    assert.ok(text.includes(q.words), `${p.slug}: «${q.words}» is not in the source at all`);
    assert.ok(text.search(vendorQuote(q.words)) >= 0, `${p.slug}: «${q.words}» is not in the source between quotation marks (a stale entry)`);
    assert.equal(text.replace(/["„”“]/g, '').search(vendorQuote(q.words, q.gloss)), -1, `${p.slug}: the same words with no marks are taken for a quote`);
    if (q.gloss === undefined) continue;
    assert.ok(text.includes(`(${q.gloss})`), `${p.slug}: the gloss «${q.gloss}» is not in the source in round brackets`);
    const cutWithGloss = text.replace(vendorQuote(q.words, q.gloss), ' ');
    const cutQuoteOnly = text.replace(vendorQuote(q.words), ' ');
    assert.ok(cutWithGloss.length < cutQuoteOnly.length, `${p.slug}: the gloss «${q.gloss}» does not stand right after the quote «${q.words}»`);
    assert.ok(!cutWithGloss.includes(`(${q.gloss})`), `${p.slug}: the gloss «${q.gloss}» is left in the text after the cut`);
  }
});

// The class: «a pair names its own vendor and Typelessity, and no other vendor of the list». The checker runs on the source of every English pair (plain words: no link text, no code),
// and on mutants of the first one: a second vendor named in prose, a vendor of the quoted list named outside the quote, the quoted list with one name added, a vendor in a heading.
test('no English pair names a vendor other than its own, outside the quoted list of the vendor', () => {
  for (const p of EN_PAIRS) assert.deepEqual(foreignVendors(plainOfMdx(source(EN_DIR, p.slug)), p), [], `${p.slug} names another vendor`);
});

test('the checker catches a second vendor, a quoted vendor named elsewhere, a longer or changed quoted span and a vendor in a heading in EVERY pair (mutants), and lets the exact quotes and the own vendor through', () => {
  for (const p of EN_PAIRS) {
    const plain = plainOfMdx(source(EN_DIR, p.slug));
    const quoted = p.quotedVendorLists ?? [];
    const own = new RegExp(p.vendorPattern, 'i');
    // a vendor of the list that is neither this pair's own nor named inside its quoted spans: the «second vendor» of the mutants
    const other = ['Velaro', 'Jotform', 'Calendly', 'Botpress'].find((v) => !own.test(v) && !quoted.some((q) => q.includes(v))) as string;
    const short = own.test('anny') ? 'Drift' : 'anny';
    // the names the entry lets through inside its quoted spans (the pair's own vendor excluded), each once
    const quotedNames = [...new Set((quoted.join(' ').match(new RegExp(ANY_VENDOR.source, 'gi')) ?? []).filter((n) => !own.test(n)))];
    for (const q of quoted) assert.ok(plain.includes(q), `${p.slug}: the control: the quoted span «${q}» is in the plain text`);
    const mutants: Array<[string, string]> = [
      ['a second vendor in prose', `${plain}\n\n${other} is cheaper than ${p.vendor} for chat.\n`],
      ['a vendor in a heading', `${plain}\n\n## ${p.vendor} or ${other}?\n`],
      ['a short vendor name (a whole word)', `${plain}\n\n${short} is a booking platform.\n`],
      ...quotedNames.map((n): [string, string] => [`the quoted vendor ${n} named outside the quote`, `${plain}\n\n${n} has its own booking page.\n`]),
      ...quoted.map((q): [string, string] => [`the quoted span «${q.slice(0, 40)}…» with one name added`, plain.replace(q, `${q}, ${other}`)]),
      ...quoted.filter((q) => quotedNames.some((n) => q.includes(n))).map((q): [string, string] => [`the quoted span «${q.slice(0, 40)}…» with one name changed`, plain.replace(q, q.replace(quotedNames.find((n) => q.includes(n)) as string, other))]),
    ];
    for (const [what, text] of mutants) {
      assert.notEqual(text, plain, `${p.slug}: mutant «${what}» did not change the text: the pattern is stale`);
      assert.notDeepEqual(foreignVendors(text, p), [], `${p.slug}: the checker missed ${what}`);
    }
    assert.deepEqual(foreignVendors(plain, p), [], `${p.slug}: the real text is clean`);
    assert.deepEqual(foreignVendors(`${p.vendor} and Typelessity; the word uncanny is not a vendor.`, p), [], `${p.slug}: the own vendor, Typelessity, and a common word that contains a vendor name`);
  }
});

test('the plain text of an .mdx drops the frontmatter, links and code, and keeps prose and table cells', () => {
  const mdx = '---\ntitle: "Velaro"\n---\n\nA [Calendly page](https://calendly.com/x) and <a href="https://noform.ai">NoForm</a> and `Cal.com` and <code>Botpress</code>.\n\n<td>Famulor says Jotform</td>\n';
  const plain = plainOfMdx(mdx);
  for (const gone of ['Velaro', 'Calendly', 'NoForm', 'Cal.com', 'Botpress']) assert.ok(!plain.includes(gone), `${gone} is still in the plain text`);
  assert.ok(plain.includes('Famulor says Jotform'), 'a table cell is prose');
});
