import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { EN_PAIRS, PL_PAIRS } from './comparison-pairs';

// TY-FSR-PAIRS-RECHECK (2026-12-05): the seven comparison pairs and the summary article were read again on the vendors' pages in one pass.
// A fact is good for 30 days from the day it was checked (resources/typelessity/competitors/CLAIMS.md, rule 4; the EU comparative-advertising
// protocol of marketing-claims-review-pl, point 9: one day of check, shown as the day of check). So none of the sixteen files is dated before the day of the check, all of them say the same
// «treat our data as out of date after» day, and a later correction moves `updatedAt` of its own file to its own day (L9(з) of blog-articles.spec.ts) with a «What changed» note of that day.

const CHECK_DAY = '2026-12-05';
const expiry = new Date(`${CHECK_DAY}T00:00:00Z`);
expiry.setUTCDate(expiry.getUTCDate() + 30);
const EXPIRY_EN = expiry.toISOString().slice(0, 10);
const EXPIRY_PL = EXPIRY_EN.split('-').reverse().join('.');

const BLOG = new URL('../src/assets/content/blog/', import.meta.url);
const SUMMARY = 'best-ai-booking-widgets-2026';
const read = (file: string): string => readFileSync(new URL(file, BLOG), 'utf8');

const EN_FILES = EN_PAIRS.map((p) => `${p.slug}.mdx`);
const PL_FILES = PL_PAIRS.map((p) => `pl/${p.slug}.mdx`);
const ALL_FILES = [...EN_FILES, ...PL_FILES, `${SUMMARY}.mdx`, `pl/${SUMMARY}.mdx`];

// TYL-RED-FIX 2.8 (06.12): a text correction after the day of the check moves `updatedAt` to the day of the correction (the guard L9(з) of blog-articles.spec.ts holds `updatedAt` not before the last
// commit of the file), so the rule of these sixteen files is «not older than the day of the check», not «equal to it»; what stays is that the newest «What changed» note of an English file is of its
// `updatedAt` and that the note of the day of the check is still there as history. The rule «not older than» was accepted by the coordinator on 06.12 22:4x: the guard mixed the day the data of a vendor was checked with `updatedAt`, and L9(з) requires `updatedAt` not before the last change (precedents FL-66, FL-UPD-1). The guard was changed by the builder in `bb507f6`; the judges of wave 3 are asked to assess it.
/** What the date rule says of one file: `updatedAt` as the front matter has it, the days of the «What changed» notes newest first (empty for a file with no notes); `[]` = it holds. */
function dateProblems(updatedAt: string, notes: readonly string[]): string[] {
  const out: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updatedAt)) out.push(`updatedAt ${updatedAt} is not a plain date YYYY-MM-DD`);
  if (!(updatedAt >= CHECK_DAY)) out.push(`updatedAt ${updatedAt} is older than the day of the check ${CHECK_DAY}`);
  if (notes.length > 0 && notes[0] !== updatedAt) out.push(`the first «What changed» note is of ${notes[0]}, updatedAt is ${updatedAt}`);
  if (notes.length > 0 && !notes.includes(CHECK_DAY)) out.push(`no note of the day of the check ${CHECK_DAY} (the history of the recheck is gone)`);
  return out;
}
const noteDays = (body: string): string[] => [...body.matchAll(/^> \*\*Updated (\d{4}-\d{2}-\d{2}) — what changed:/gm)].map((m) => m[1]!);

test('the set is the sixteen files of the recheck: seven pairs in each language and the summary in each', () => {
  assert.equal(EN_FILES.length, 7);
  assert.equal(PL_FILES.length, 7);
  assert.equal(ALL_FILES.length, 16);
});

test('each of the sixteen files carries a day of change, written as a plain date, that is not older than the day of the check as updatedAt', () => {
  // one guard for all sixteen: the format and «not older than» of dateProblems; the notes are checked for the English files by the two tests below
  const bad = ALL_FILES.flatMap((f) => dateProblems(String(matter(read(f)).data['updatedAt']), []).map((x) => `${f}: ${x}`));
  assert.deepEqual(bad, []);
});

test('the date rule is red on a file older than the check, on an updatedAt that is not a plain date, on a first note that is not of updatedAt and on a lost note of the check, and green on the files as they are', () => {
  for (const [name, updatedAt, notes] of [
    ['updatedAt a day before the check', '2026-12-04', ['2026-12-04', '2026-11-27']],
    ['a correction after the check with no note of its day', '2026-12-06', ['2026-12-05', '2026-11-27']],
    ['a note of a day the file does not carry as updatedAt', '2026-12-05', ['2026-12-06', '2026-12-05']],
    ['the note of the day of the check removed', '2026-12-06', ['2026-12-06', '2026-11-27']],
    ['updatedAt as a Date (no quotes)', 'Sat Dec 05 2026 00:00:00 GMT+0000', []],
  ] as const) assert.notDeepEqual(dateProblems(updatedAt, notes), [], `the date rule stays green on: ${name}`);
  assert.deepEqual(dateProblems('2026-12-05', ['2026-12-05', '2026-11-27']), [], 'a file of the day of the check');
  assert.deepEqual(dateProblems('2026-12-06', ['2026-12-06', '2026-12-05', '2026-11-27']), [], 'a file corrected after the check');
  assert.deepEqual(dateProblems('2026-12-05', []), [], 'a Polish file has no notes');
});

test('each English pair says one expiry day, thirty days after the check, its newest «What changed» note is of its own updatedAt, and the note of the day of the check stays below as history', () => {
  const bad: string[] = [];
  for (const f of EN_FILES) {
    const body = matter(read(f)).content;
    const days = [...body.matchAll(/out of date after (\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
    if (days.length !== 1 || days[0] !== EXPIRY_EN) bad.push(`${f}: expiry ${days.join(', ') || '(none)'}, expected ${EXPIRY_EN} once`);
    const notes = noteDays(body);
    if (notes.length === 0) bad.push(`${f}: no «Updated» note`);
    bad.push(...dateProblems(String(matter(read(f)).data['updatedAt']), notes).map((x) => `${f}: ${x}`));
  }
  assert.deepEqual(bad, []);
});

test('each Polish pair and the Polish summary say one expiry day, thirty days after the check', () => {
  const bad: string[] = [];
  for (const f of [...PL_FILES, `pl/${SUMMARY}.mdx`]) {
    const days = [...matter(read(f)).content.matchAll(/[Pp]o (\d{2}\.\d{2}\.\d{4}) traktuj nasze dane/g)].map((m) => m[1]);
    if (days.length !== 1 || days[0] !== EXPIRY_PL) bad.push(`${f}: expiry ${days.join(', ') || '(none)'}, expected ${EXPIRY_PL} once`);
  }
  assert.deepEqual(bad, []);
});

// TYL-RED-FIX 2.2 (lawyer AL-2, 06.12): the English summary carries the expiry line as the Polish one and every pair do (it kept none before: the lawyer found the asymmetry). One line, the day of the pairs,
// outside the «What changed» notes (the first note of the day of the check says no expiry day), and without the day the terms were read (that day stands in the method section).
test('the English summary says one expiry day, thirty days after the check, in a line of its own text and not in a note, and its first «What changed» note is of its own updatedAt', () => {
  const body = matter(read(`${SUMMARY}.mdx`)).content;
  const days = [...body.matchAll(/out of date after (\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
  assert.deepEqual(days, [EXPIRY_EN], `the expiry of the English summary: ${days.join(', ') || '(none)'}, expected ${EXPIRY_EN} once`);
  const line = body.split('\n').find((l) => l.includes('out of date after')) ?? '';
  assert.ok(!line.startsWith('>'), 'the expiry line is part of a «What changed» note');
  assert.ok(!line.includes('2026-11-26'), 'the expiry line holds the day of the check only: the day of the terms stands in the method section');
  const notes = noteDays(body);
  assert.ok(notes.length > 0, 'the English summary has «What changed» notes');
  assert.deepEqual(dateProblems(String(matter(read(`${SUMMARY}.mdx`)).data['updatedAt']), notes), [], 'the date rule for the English summary');
});

// Q-1 of the card: the pages of Jotform AI Agents and SimplyBook.me are not read again, so the one thing the summary says about them (their terms
// forbid automated reading) carries the day those terms were read; the day stands in the method section, never in the expiry line.
test('the summary says the day it read the terms of the two vendors it did not read, in the method section and not in the expiry line', () => {
  const section = (file: string, heading: string): string => {
    const body = matter(read(file)).content;
    const from = body.indexOf(`## ${heading}`);
    assert.ok(from > -1, `${file}: no «${heading}»`);
    const next = body.indexOf('\n## ', from + 3);
    return body.slice(from, next === -1 ? undefined : next);
  };
  assert.ok(section(`${SUMMARY}.mdx`, 'How was this compared?').includes('as we read them on 2026-11-26'));
  assert.ok(section(`pl/${SUMMARY}.mdx`, 'Jak sprawdzaliśmy to zestawienie?').includes('oba regulaminy czytaliśmy 26.11.2026'));
  const expiryLine = matter(read(`pl/${SUMMARY}.mdx`)).content.split('\n').find((l) => l.includes('traktuj nasze dane'));
  assert.ok(expiryLine && !expiryLine.includes('26.11.2026'), 'the expiry line holds the day of the check only');
});

// Q-3 of the card: a «(read …)» in brackets says the page reads so today, so it may carry the day of this check only; a page read earlier and not
// again is told in the past tense with its day in the sentence. The Polish files are outside: their «(odczyt …)» records the source of a law.
test('no English file of the task keeps a «read» date in brackets older than the day of the check', () => {
  const dates = [...EN_FILES, `${SUMMARY}.mdx`].flatMap((f) =>
    [...read(f).matchAll(/read (\d{4}-\d{2}-\d{2})\)/g)].map((m) => ({ file: f, day: m[1] })),
  );
  assert.ok(dates.length > 0, 'the guard found no date at all');
  assert.deepEqual(dates.filter((d) => d.day < CHECK_DAY).map((d) => `${d.file}: ${d.day}`), []);
});

// Q-3 of the card: Famulor's widget documentation page does not name Polish, the widget feature page does; a sentence that quotes the «86
// languages» of the first one has to carry the second one on the same line, otherwise it reads as «Famulor has no Polish».
test('every line that quotes the 86 languages of Famulor also names the widget feature page', () => {
  const lines = ALL_FILES.flatMap((f) =>
    read(f)
      .split('\n')
      .filter((l) => /86\s(?:languages|języków)/.test(l))
      .map((l) => ({ file: f, line: l })),
  );
  assert.equal(lines.length, 5, 'the EN pair, the PL pair, the EN summary and two lines of the PL summary');
  const bare = lines.filter((l) => !/famulor\.io\/feature\/web-widget|[Ss]trona\sfunkcji\swidżetu/.test(l.line));
  assert.deepEqual(bare.map((l) => `${l.file}: ${l.line.slice(0, 80)}`), []);
});
