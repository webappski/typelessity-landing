import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { countClaims } from './claims-dictionary';
import { PL } from '../src/app/i18n/translations.pl';
import { WEB_DEVELOPERS_PL } from '../src/app/pages/for-web-developers/for-web-developers.content.pl';

// TYL-PL-HUB-CONSENT (Q1208-2, 2026-12-08): the Polish hub /pl says, right after the three steps and before the prices, that consent is asked before the chat and where the data
// is processed (resources/typelessity/competitors/CLAIMS.md:43–44 in Polish, the three lines approved word for word by the founder on 08.12), with a link to /gdpr marked
// «po angielsku»; its last note no longer says that only this page and the articles are in Polish, and links the Polish page for web developers.
// Read from the built bytes, the bytes curl receives (`npm run build` first); LANDING_DIST points it at another copy of dist/typelessity-landing/browser (the mutation run).
//   H1  the data paragraph: one, between the steps and the prices, its text is the Polish map's, its link goes to /gdpr with the label of the same link on /pl/dla-tworcow-stron
//   H2  the class of the claim (CLAIMS.md:43–44), not its words: consent before the chat; the EU never without the US and the 2021 clauses; «trenuje» only with the 30 days and the DPA
//   H3  the note: the old sentence is gone in every spelling of a space; the link to /pl/dla-tworcow-stron reads as the map says, and the page it opens is in the build
//   H4  no forbidden data claim on /pl (CLAIMS.md:77): the dictionary (K4/K5) and the Polish forms
//   H5  self-check: H2 and H4 catch their samples and let the approved text through (every mutant of the build also breaks H1, so their need is shown here)
// The fragments in H2 and H4 are the class, deliberately not derived from PL['hub.data']: derived, the guard would agree with any text.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const WEBDEV = '/pl/dla-tworcow-stron';

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
/** Any run of white space (a no-break space too) is one space. */
const norm = (s: string): string => s.replace(/\s+/g, ' ').trim();
/** The text a reader sees in a piece of built HTML. */
const visible = (html: string): string => norm(decode(html.replace(/<[^>]+>/g, '')));

const read = (rel: string): string => {
  const p = join(BROWSER, rel);
  if (!existsSync(p)) throw new Error(`${p} missing — run \`npm run build\` before this check.`);
  return readFileSync(p, 'utf8');
};
const mainOf = (html: string): string => /<main\b[\s\S]*?<\/main>/.exec(html)?.[0] ?? '';

interface Link { readonly href: string | undefined; readonly text: string }
const linksOf = (html: string): Link[] =>
  [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ href: /\shref="([^"]*)"/.exec(m[1])?.[1], text: visible(m[2]) }));

/** The data paragraphs of the hub (`<p … data-hub-data …>`), as built HTML. */
const dataParagraphs = (main: string): string[] => [...main.matchAll(/<p\b[^>]*\bdata-hub-data\b[^>]*>[\s\S]*?<\/p>/g)].map((m) => m[0]);

/** What is wrong with the text of the data paragraph against the class of CLAIMS.md:43–44. Empty when right. */
function dataLineProblems(text: string): string[] {
  const t = norm(text);
  const problems: string[] = [];
  if (!t.includes('pyta o zgodę, zanim rozpocznie się czat')) problems.push('no «pyta o zgodę, zanim rozpocznie się czat» (consent before the chat, CLAIMS.md:43)');
  // the EU is said in one sentence with the US and the 2021 clauses (CLAIMS.md:44: never «EU-hosted» alone)
  if (!/\bUE\b[^.]*;[^.]*\bUSA\b[^.]*\b2021\b/.test(t)) problems.push('the EU is not said in one sentence with the US and the 2021 clauses');
  if (/trenuj/i.test(t) && !(/\b30 dni\b/.test(t) && /\bDPA\b/.test(t))) problems.push('«trenuje» without the 30 days of OpenAI and the DPA (F-24, F-25)');
  return problems;
}

/** The forbidden data claims in Polish (CLAIMS.md:77 and the rules next to it). */
const FORBID_PL = /zgodn\p{L}*\s+z\s+RODO|wszystkie\s+dane|compliant|w\s+pełni\s+zgodn|(?:tylko|wyłącznie)\s+w\s+UE|nie\s+opuszcza\p{L}*/iu;

const expected = (key: string, slot: string, linkKey: string): string => norm(PL[key]!.replace(slot, PL[linkKey]!));

test('H1 /pl: one data paragraph, after the three steps and before the prices; its text is the Polish map\'s; its link goes to /gdpr and reads as the same link on /pl/dla-tworcow-stron', () => {
  const main = mainOf(read('pl/index.html'));
  const paras = dataParagraphs(main);
  assert.equal(paras.length, 1, 'one <p data-hub-data> in <main>');
  const at = main.indexOf(paras[0]!);
  const steps = main.indexOf('</ol>');
  const pricingStart = PL['hub.pricing']!.split('{')[0]!;
  const prices = main.search(new RegExp(`<p\\b[^>]*>\\s*${pricingStart.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.ok(steps >= 0 && prices >= 0, 'the steps and the price paragraph are on the page');
  assert.ok(steps < at && at < prices, `the data paragraph stands after the steps (${steps}) and before the prices (${prices}), at ${at}`);
  assert.equal(visible(paras[0]!), expected('hub.data', '{gdprLink}', 'hub.data.link'));
  const links = linksOf(paras[0]!);
  assert.deepEqual(links, [{ href: WEB_DEVELOPERS_PL.data.privacy.href, text: norm(WEB_DEVELOPERS_PL.data.privacy.label) }], 'one link, to /gdpr, «Dane i prywatność (po angielsku)»');
  assert.equal(norm(PL['hub.data.link']!), norm(WEB_DEVELOPERS_PL.data.privacy.label), 'the label is the one of the same link on /pl/dla-tworcow-stron');
});

test('H2 /pl: the data paragraph keeps the class of CLAIMS.md:43–44 (consent before the chat; the EU only with the US and the 2021 clauses; «trenuje» only with 30 days and the DPA)', () => {
  const paras = dataParagraphs(mainOf(read('pl/index.html')));
  assert.ok(paras.length >= 1, 'the data paragraph is on the page');
  for (const p of paras) assert.deepEqual(dataLineProblems(visible(p)), []);
});

test('H3 /pl: the old sentence is gone in every spelling of a space; the note links /pl/dla-tworcow-stron with the text of the map, and that page is in the build', () => {
  const html = read('pl/index.html');
  assert.doesNotMatch(visible(html), /Po polsku są ta strona i artykuły poniżej/, 'no «Po polsku są ta strona i artykuły poniżej»');
  const main = mainOf(html);
  const toWebdev = linksOf(main).filter((l) => l.href === WEBDEV);
  assert.deepEqual(toWebdev, [{ href: WEBDEV, text: norm(PL['hub.note.link']!) }], `one link in <main> to ${WEBDEV}, «${norm(PL['hub.note.link']!)}»`);
  const note = expected('hub.note', '{webdevLink}', 'hub.note.link');
  const paras = [...main.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/g)].map((m) => visible(m[0]));
  assert.ok(paras.includes(note), `a paragraph reads «${note}»`);
  assert.ok(existsSync(join(BROWSER, WEBDEV.slice(1), 'index.html')), `${WEBDEV} is in the build`);
});

test('H4 /pl: no forbidden data claim (CLAIMS.md:77): none of the dictionary, none of the Polish forms', () => {
  const html = read('pl/index.html');
  assert.deepEqual(countClaims(html, '/pl'), {}, '/pl raw HTML holds no claim of the dictionary');
  assert.doesNotMatch(visible(html), FORBID_PL);
});

test('H5 self-check: H2 and H4 catch their samples and let the approved text through', () => {
  const approved = expected('hub.data', '{gdprLink}', 'hub.data.link');
  assert.deepEqual(dataLineProblems(approved), [], 'the approved text passes');
  assert.doesNotMatch(approved, FORBID_PL, 'the approved text holds no forbidden form');
  assert.notDeepEqual(dataLineProblems(approved.replace('pyta o zgodę, ', '')), [], 'no consent → caught');
  assert.notDeepEqual(dataLineProblems(approved.replace(/w USA/g, 'w UE')), [], 'the EU without the US → caught');
  assert.notDeepEqual(dataLineProblems('Typelessity pyta o zgodę, zanim rozpocznie się czat. Dane są w UE.'), [], '«EU-hosted» alone → caught');
  assert.notDeepEqual(dataLineProblems('Typelessity pyta o zgodę, zanim rozpocznie się czat. Usługa działa w UE; OpenAI przetwarza dane w USA (klauzule z 2021 r.). Typelessity nie trenuje modeli.'), [], '«nie trenuje» without 30 days and the DPA → caught');
  for (const bad of ['Jest zgodny z RODO.', 'Wszystkie dane zostają w UE.', 'GDPR compliant', 'Dane przetwarzamy tylko w UE.', 'Dane nie opuszczają Europy.']) assert.match(bad, FORBID_PL, bad);
});
