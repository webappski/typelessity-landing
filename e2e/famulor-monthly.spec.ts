import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// TY-A11-FAMULOR-MONTHLY (Q1208-5, 2026-12-08): the Famulor row of the vendor table in the summary article best-ai-booking-widgets-2026 quotes the monthly
// prices the strategist read on 2026-12-08 behind the Monthly toggle of famulor.io/pricing («Plus €35/mo», «Pro €129/mo», «Agency €259/mo»), instead of saying
// that they were not visible; the Polish list of what we could not read no longer names Famulor's monthly prices. Read from the built bytes, the bytes curl
// receives (`npm run build` first); LANDING_DIST points it at another copy of dist/typelessity-landing/browser (the mutation run puts one defect back in a copy).

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const HUB = 'best-ai-booking-widgets-2026';

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

const read = (rel: string): string => {
  const p = join(BROWSER, rel);
  if (!existsSync(p)) throw new Error(`${p} missing — run \`npm run build\` before this check.`);
  return readFileSync(p, 'utf8');
};

interface Lang {
  readonly rel: string;
  /** a piece of the Famulor cell of the vendor table that no other row has */
  readonly anchor: string;
  readonly monthly: string;
  /** words the Famulor row no longer says */
  readonly rowGone: readonly string[];
  /** words the whole page no longer says */
  readonly pageGone: readonly string[];
}

const LANGS: Readonly<Record<'en' | 'pl', Lang>> = {
  en: {
    rel: `blog/${HUB}/index.html`,
    anchor: 'Then €0.15 per minute',
    monthly: 'Monthly toggle (read 2026-12-08): "Plus €35/mo", "Pro €129/mo", "Agency €259/mo"',
    rowGone: ['not visible'],
    pageGone: ['not visible on the page we read'],
  },
  pl: {
    rel: `pl/blog/${HUB}/index.html`,
    anchor: 'Pay as you go: 0 € na start',
    monthly: 'przy przełączniku Monthly (odczyt 08.12.2026): „Plus €35/mo”, „Pro €129/mo”, „Agency €259/mo”',
    rowGone: ['nie widać'],
    pageGone: ['jak ceny Famulor wyglądają przy rozliczeniu miesięcznym'],
  },
};

/** What is wrong with the Famulor monthly prices on one built page; empty when right. */
function famulorProblems(html: string, lang: Lang): string[] {
  const rows = (html.match(/<tr\b[\s\S]*?<\/tr>/g) ?? []).map(text).filter((r) => r.includes(lang.anchor));
  if (rows.length !== 1) return [`${rows.length} rows hold «${lang.anchor}», not 1`];
  const problems: string[] = [];
  if (!rows[0].includes(lang.monthly)) problems.push(`the Famulor row does not quote «${lang.monthly}»`);
  for (const g of lang.rowGone) if (rows[0].includes(g)) problems.push(`the Famulor row still says «${g}»`);
  const page = text(html);
  for (const g of lang.pageGone) if (page.includes(g)) problems.push(`the page still says «${g}»`);
  return problems;
}

for (const [code, lang] of Object.entries(LANGS)) {
  test(`M1 ${code}: the Famulor row of /${lang.rel.replace('/index.html', '')} quotes the monthly prices read on 2026-12-08, and the page no longer says they were not visible`, () => {
    assert.deepEqual(famulorProblems(read(lang.rel), lang), []);
  });
}

test('M2 (self-check): famulorProblems is red on each defect, in each language, and green on the right row', () => {
  const row = (lang: Lang, cell: string) => `<table><tr><td>Famulor</td><td>${lang.anchor}; ${cell}</td></tr><tr><td>other</td><td>x</td></tr></table>`;
  const { en, pl } = LANGS;
  assert.deepEqual(famulorProblems(row(en, en.monthly), en), [], 'en: the right row');
  assert.deepEqual(famulorProblems(row(pl, pl.monthly.replace(/ /g, '&nbsp;')), pl), [], 'pl: the right row, with no-break spaces');
  assert.notDeepEqual(famulorProblems(row(en, 'monthly prices were not visible on the page we read'), en), [], 'en: the old cell');
  assert.notDeepEqual(famulorProblems(row(en, `${en.monthly}; monthly prices were not visible`), en), [], 'en: the new quote beside the old words');
  assert.notDeepEqual(famulorProblems(row(en, en.monthly.replace('€35', '€27')), en), [], 'en: a wrong monthly price');
  assert.notDeepEqual(famulorProblems(row(pl, 'cen przy przełączniku Monthly na odczytanej stronie nie widać'), pl), [], 'pl: the old cell');
  assert.notDeepEqual(famulorProblems(row(pl, pl.monthly.replace('„Agency €259/mo”', '')), pl), [], 'pl: a monthly price missing');
  assert.notDeepEqual(famulorProblems(`${row(pl, pl.monthly)}<p>jak ceny Famulor wyglądają przy rozliczeniu miesięcznym oraz</p>`, pl), [], 'pl: the list of what we could not read still names Famulor');
  assert.deepEqual(famulorProblems(row(en, en.monthly).replace(en.anchor, ''), en), [`0 rows hold «${en.anchor}», not 1`], 'en: no Famulor row');
  assert.deepEqual(famulorProblems(row(en, en.monthly).repeat(2), en), [`2 rows hold «${en.anchor}», not 1`], 'en: two Famulor rows');
});
