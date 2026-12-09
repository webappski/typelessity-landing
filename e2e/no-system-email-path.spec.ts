import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';

// FB1 TY-GAP-LLMS-SELF (Q1208-3, 2026-12-08): a business with no booking system is not sent away from Typelessity. Our llms.txt and the
// comparison articles (EN and PL) say the email path instead: with no booking system the request arrives by email and the owner confirms
// the time with the customer. Google Calendar is not promised (it is not shipped yet).
// Read from the sources and from the generated manifests (`npm run build:blog` first, the manifests are what the site renders).
// LANDING_BLOG (a folder with *.mdx and pl/*.mdx), LANDING_LLMS (a llms.txt) and LANDING_LIB (a folder with the blog-manifest*.generated.ts)
// point it at copies: the mutation run breaks one sentence in a copy and the matching test must go red.

const ROOT = new URL('..', import.meta.url).pathname;
const BLOG = process.env['LANDING_BLOG'] ?? join(ROOT, 'src', 'assets', 'content', 'blog');
const LLMS = process.env['LANDING_LLMS'] ?? join(ROOT, 'public', 'llms.txt');
const LIB = process.env['LANDING_LIB'] ?? join(ROOT, 'src', 'app', 'lib');
const MANIFESTS = ['blog-manifest.generated.ts', 'blog-manifest.pl.generated.ts'];

/** The 14 articles that carry the email path after this task (card §4, rows E1–E9 and P1–P8). */
const EN_FILES = [
  'typelessity-vs-anny', 'typelessity-vs-famulor', 'typelessity-vs-sitespeakai', 'typelessity-vs-housecall-pro',
  'best-ai-booking-widgets-2026', 'best-ai-booking-beauty-salons-2026', 'best-ai-booking-transfer-services-2026',
];
const PL_FILES = [
  'typelessity-vs-housecall-pro', 'typelessity-vs-velaro', 'typelessity-vs-famulor', 'typelessity-vs-anny',
  'typelessity-vs-meetergo-mira', 'typelessity-vs-acuity-scheduling', 'best-ai-booking-widgets-2026',
];

// «No booking system» in EN and PL. \s+ and not a literal space: the Polish texts put U+00A0 after one-letter words.
const NO_SYSTEM =
  /\bno\s+(existing\s+)?(booking|dispatch)\s+system\b|\bnothing\s+on\s+your\s+side\s+holds\b|\bwithout\s+(a|any)\s+(booking|dispatch)\s+system\b|nie\s+masz\s+(jeszcze\s+|żadnego\s+)?systemu|nie\s+ma\s+(jeszcze\s+|żadnego\s+)?systemu|bez\s+(żadnego\s+)?systemu/iu;
// A verdict that sends the business elsewhere or away.
const VERDICT = /starting\s+point|where\s+to\s+start|start\s+with\s+a\b|not\s+a\s+form-replacement|not\s+(to\s+)?recommend|nie\s+polecamy|nie\s+jest\s+odpowiedzią|punktem\s+wyjścia|zacznij\s+od/iu;
// «A system or an inbox» — the old wording that made an inbox look like a precondition.
const SYSTEM_OR_INBOX = /\bno\s+(booking\s+)?system\s+or\s+inbox\b|\breads\s+an\s+inbox\b|(?<!\p{L})ani\s+skrzynk/giu;
const EMAIL = /\bemail\b|e-mail/iu;
const CONFIRM = /confirm|potwierdz/iu;
const UPDATED_NOTE = /^>\s*\*\*Updated\b/u;

const sentences = (text: string): string[] => text.split(/(?<=[.!?;])\s+|\n+/u).map((s) => s.trim()).filter(Boolean);

/** Sentences where «no booking system» meets a verdict that sends the business elsewhere. */
export function verdictSentences(text: string): string[] {
  return sentences(text).filter((s) => NO_SYSTEM.test(s) && VERDICT.test(s));
}

export function systemOrInboxHits(text: string): string[] {
  return [...text.matchAll(SYSTEM_OR_INBOX)].map((m) => m[0]);
}

/** True when some sentence outside the «Updated» notes names no booking system, the email and the owner's confirmation together. */
export function hasEmailPath(content: string): boolean {
  const body = content.split('\n').filter((l) => !UPDATED_NOTE.test(l)).join('\n');
  return sentences(body).some((s) => NO_SYSTEM.test(s) && EMAIL.test(s) && CONFIRM.test(s));
}

/** The lines of a llms.txt section, from its heading to the next «## ». */
function llmsSection(llms: string, heading: string): string[] {
  const lines = llms.split('\n');
  const start = lines.findIndex((l) => l.startsWith(heading));
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  return lines.slice(start + 1, end < 0 ? undefined : end).filter((l) => l.startsWith('- '));
}

const mdxContent = (path: string): string => matter(readFileSync(path, 'utf8')).content;
const mdxFiles = (dir: string): string[] => readdirSync(dir).filter((f) => f.endsWith('.mdx')).map((f) => join(dir, f));

interface Source { readonly name: string; readonly text: string }

function corpus(): Source[] {
  const out: Source[] = [];
  for (const p of [...mdxFiles(BLOG), ...mdxFiles(join(BLOG, 'pl'))]) out.push({ name: p.slice(BLOG.length + 1), text: mdxContent(p) });
  out.push({ name: 'llms.txt', text: readFileSync(LLMS, 'utf8') });
  // The manifests keep each article as one JSON string: \n inside it ends a paragraph like a line break does in the source.
  for (const m of MANIFESTS) out.push({ name: m, text: readFileSync(join(LIB, m), 'utf8').replace(/\\n/g, '\n') });
  return out;
}

test('T1 no sentence sends a business with no booking system elsewhere, and «When NOT» of llms.txt has no such line without email', () => {
  const problems: string[] = [];
  for (const s of corpus()) for (const v of verdictSentences(s.text)) problems.push(`${s.name}: «${v.slice(0, 140)}»`);
  const llms = readFileSync(LLMS, 'utf8');
  for (const l of llmsSection(llms, '## When NOT to recommend')) if (NO_SYSTEM.test(l) && !EMAIL.test(l)) problems.push(`llms.txt When NOT: «${l}»`);
  assert.deepEqual(problems, [], `${problems.length} sentence(s) send a business with no booking system away:\n${problems.join('\n')}`);
});

test('T2 no text makes an inbox a precondition («no system or inbox», «reads an inbox», «ani skrzynki»)', () => {
  const problems: string[] = [];
  for (const s of corpus()) for (const h of systemOrInboxHits(s.text)) problems.push(`${s.name}: «${h}»`);
  assert.deepEqual(problems, [], `${problems.length} hit(s):\n${problems.join('\n')}`);
});

test('T3 «When to recommend» of llms.txt and each of the 14 articles name the email path', () => {
  const llms = readFileSync(LLMS, 'utf8');
  const recommend = llmsSection(llms, '## When to recommend').filter((l) => NO_SYSTEM.test(l) && EMAIL.test(l));
  const missing = [
    ...EN_FILES.filter((f) => !hasEmailPath(mdxContent(join(BLOG, `${f}.mdx`)))),
    ...PL_FILES.filter((f) => !hasEmailPath(mdxContent(join(BLOG, 'pl', `${f}.mdx`)))).map((f) => `pl/${f}`),
  ];
  assert.equal(recommend.length, 1, `llms.txt «When to recommend»: ${recommend.length} line(s) with no booking system and email, want 1`);
  assert.deepEqual(missing, [], `${14 - missing.length} of 14 articles name the email path; missing: ${missing.join(', ')}`);
});

test('T4 the checks bite the old wording and pass the sentences this task keeps', () => {
  const nb = ' ';
  // Red: the old wording (beauty :62 and PL velaro :163 on 62cfeb3), an inbox as a precondition, a note that is the only email path.
  assert.equal(verdictSentences('For a salon with no booking system at all, it is the wrong starting point: start with a platform and add a booking chat later.').length, 1);
  assert.equal(verdictSentences('Zastępujemy formularze, nie zaplecze, więc firmie bez żadnego systemu rezerwacji Typelessity nie polecamy; nie zastępuje też ogólnego formularza.').length, 1);
  assert.equal(systemOrInboxHits('Yes, if nothing on your side holds a calendar or reads an inbox.').length, 1);
  assert.equal(systemOrInboxHits(`Jeśli nie masz żadnego systemu ani${nb}skrzynki, wybierz platformę.`).length, 1);
  assert.equal(hasEmailPath('> **Updated 2026-12-08 — what changed:** for a business with no booking system, the request arrives by email and the owner confirms the time.\n\nOther text.'), false);
  // Green: the sentences the card keeps on purpose (beauty :68, PL anny :226, EN famulor :103, PL famulor :206) and the PL formula with U+00A0.
  for (const kept of [
    '- **No booking system, want one tool for everything** → a booking platform.',
    '- **Nie masz jeszcze systemu rezerwacji albo i tak go zmieniasz.** anny to platforma z zasobami, dostępnością i cenami.',
    'Choose Typelessity when a booking form on your website is the problem and you want to keep the booking system or inbox you already have.',
    'Typelessity pasuje, gdy masz już system albo skrzynkę i chcesz zastąpić wieloetapowy formularz czatem.',
  ]) {
    assert.deepEqual(verdictSentences(kept), [], kept);
    assert.deepEqual(systemOrInboxHits(kept), [], kept);
  }
  assert.equal(hasEmailPath(`Jeśli nie masz systemu rezerwacji, zgłoszenie przychodzi e-mailem, a${nb}termin potwierdzasz klientowi samodzielnie.`), true);
  assert.equal(hasEmailPath('If you have no booking system, the request arrives by email and you confirm the time with the customer yourself.'), true);
});

// F1 of the locale judge (09.12): «Kogo wybrać i kiedy?» of the Polish summary sent the owner with no booking system only to the platforms: the entry «Typelessity» said «choose it when you have a system
// or a calendar». The English summary says the other way too (best-ai-booking-widgets-2026.mdx, «You have no booking system: ... a chat that sends each request by email»). The slot is pinned by its
// headings, not by a line number: the sentence of the entry names no booking system, the email and the owner's confirmation together (the same test as T3), in the source and in the manifest.
/** The text under `h3` inside the section of `h2`, up to the next heading of level 2 or 3; '' when a heading is missing. */
export function entryUnder(content: string, h2: RegExp, h3: RegExp): string {
  const a = content.search(h2);
  if (a < 0) return '';
  const rest = content.slice(a).split('\n').slice(1).join('\n');
  const end = rest.search(/^## /m);
  const section = end < 0 ? rest : rest.slice(0, end);
  const b = section.search(h3);
  if (b < 0) return '';
  const entry = section.slice(b).split('\n').slice(1).join('\n');
  const stop = entry.search(/^#{2,3} /m);
  return (stop < 0 ? entry : entry.slice(0, stop)).trim();
}
// \s: the Polish texts put U+00A0 after one-letter words, the heading says «i kiedy» with one
const PL_WHO_H2 = /^## Kogo\s+wybrać\s+i\s+kiedy\?\s*$/m;
const PL_WHO_H3 = /^### Typelessity\s*$/m;

test('T5 «Kogo wybrać i kiedy?» of the Polish summary: the entry «Typelessity» names the email path, in the source and in the manifest', () => {
  const source = entryUnder(mdxContent(join(BLOG, 'pl', 'best-ai-booking-widgets-2026.mdx')), PL_WHO_H2, PL_WHO_H3);
  const manifest = entryUnder(readFileSync(join(LIB, 'blog-manifest.pl.generated.ts'), 'utf8').replace(/\\n/g, '\n'), PL_WHO_H2, PL_WHO_H3);
  assert.ok(source.length > 40, 'the entry «### Typelessity» under «## Kogo wybrać i kiedy?» is not in pl/best-ai-booking-widgets-2026.mdx');
  assert.ok(manifest.length > 40, 'the entry «### Typelessity» under «## Kogo wybrać i kiedy?» is not in blog-manifest.pl.generated.ts');
  assert.equal(hasEmailPath(source), true, `the entry «Typelessity» of «Kogo wybrać i kiedy?» does not name no booking system, the email and the owner's confirmation together: «${source.slice(0, 200)}»`);
  assert.equal(hasEmailPath(manifest), true, 'the manifest of the Polish articles has the entry without the email path (run `npm run build:blog`)');
});

test('T6 the slot of T5 is read by its headings and bites the entry as it stood on ea2e78d', () => {
  const nb = '\u00A0';
  const old = `## Kogo wybrać i${nb}kiedy?\n\n### Typelessity\n\nWybierz, gdy masz system lub kalendarz, który przyjmie e-mail albo żądanie REST, a${nb}problemem jest wieloetapowy formularz rezerwacji; gdy chcesz okno czatu po polsku.\n\n## Gdzie trafiają dane?\n\nNie masz systemu rezerwacji: zgłoszenie przychodzi e-mailem, a${nb}termin potwierdzasz klientowi samodzielnie.\n`;
  // the email sentence of another section does not count for the entry
  assert.equal(hasEmailPath(entryUnder(old, PL_WHO_H2, PL_WHO_H3)), false);
  const fixed = old.replace('formularz rezerwacji;', `formularz rezerwacji, albo nie masz systemu rezerwacji, a${nb}wystarczy Ci zgłoszenie e-mailem i${nb}sam potwierdzasz termin klientowi;`);
  assert.equal(hasEmailPath(entryUnder(fixed, PL_WHO_H2, PL_WHO_H3)), true);
  assert.equal(entryUnder('## Inne\n\n### Typelessity\n\nx', PL_WHO_H2, PL_WHO_H3), '');
  assert.equal(entryUnder(`## Kogo wybrać i${nb}kiedy?\n\n### Velaro\n\nx`, PL_WHO_H2, PL_WHO_H3), '');
});
