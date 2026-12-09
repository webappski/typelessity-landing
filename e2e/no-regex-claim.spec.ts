import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// TY-NO-REGEX-CLAIM (Q1208-7, card 17 of the strategist, decisions of the director in the card of the task, 09.12).
// The landing said that Typelessity uses «no regex, no hardcoded patterns, no language switches». The code of the product (origin/main
// 0bbc1df) has checks of the values the model returns (the shape of an email, a phone number, a date or a time, the limits and the patterns
// the owner sets: packages/shared/src/state-machine/guards.ts), word lists in several languages (name-words.ts, sensitive-data.ts) and a
// state machine of the session. The classes of the guard:
//   R1  no page, llms file or structured data of the build says one of the old claims (the forms are listed in FORBIDDEN);
//   R2  no source of src/ (pages, blog posts, their generated manifests) says it either (a place the prerender does not reach yet);
//   R3  the new sentence is there: seven slots carry «the shape of an email, phone number, date or time» (how-it-works twice);
//   R4  the language-specific part is named where the old text denied it (25-languages-one-prompt, llms-full.txt) and both posts carry
//       the note «Updated 2026-12-09 — what changed»;
//   R5  the checker itself: it catches each old form and lets the new sentences through.
// H-1 of the round of 09.12 (acceptance FL-1209-3, ad-law H1): four more forms of the same class, «the language part of the code is only the labels»,
// stood in 25-languages-one-prompt (the summary, the section on language detection, the FAQ answer «what is translated by hand»); they are listed in FORBIDDEN too.
// It reads the bytes a visitor and an AI crawler receive (dist/typelessity-landing/browser: html and txt, JSON-LD included) and the sources
// of src/. Run `npm run build` first. LANDING_DIST / LANDING_SRC point the guard at another copy (the mutation runs feed them a copy with
// the old text put back; each must go red).

const DIST = process.env['LANDING_DIST'] ?? join(process.cwd(), 'dist', 'typelessity-landing', 'browser');
const SRC = process.env['LANDING_SRC'] ?? join(process.cwd(), 'src');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** What a reader sees: no scripts or styles, no tags, entities decoded, whitespace collapsed. */
function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ');
}

// ── R1/R2: the old forms ─────────────────────────────────────────────────────────────────────────
// «per-language codepath is the wrong abstraction» (single-gpt-call), the headings «the trap of per-language code?» and «When per-language
// code is the right choice» and «a slightly larger model than a regex» (25-languages-one-prompt) are about other teams' ways: none of the
// forms below matches them.
const FORBIDDEN: ReadonlyArray<readonly [string, RegExp]> = [
  ['no regex', /\bno regex\b/i],
  ['no hardcoded regex/pattern', /\bno hardcoded (?:regex|patterns?)\b/i],
  ['hardcoded regex', /\bhardcoded regex\b/i],
  ['no hardcoding', /\bno hardcoding\b/i],
  ['no language switches', /\bno language switch/i],
  ['no per-language code', /\bno per-language code\b/i],
  ['without a per-language codepath', /\bwithout a per-language codepath\b/i],
  ['separate codepath', /\bseparate codepath\b/i],
  ['only the per-locale widget strings', /\bonly the per-locale widget strings\b/i],
  ['never matches words with regex', /\bmatches words like .{0,12}airport.{0,12} with regex\b/i],
  ['no multi-turn state machine', /\bno multi-turn state machine\b/i],
  ['not pattern-driven', /\bnot pattern-driven\b/i],
  // H-1 (09.12): the code of the product also keeps word lists per language (name-words.ts, sensitive-data.ts, guards.ts, described-need.ts, date.ts) and a row of
  // messages per locale (ui-presets.ts), so a new language is more than translated widget strings and the code is not only the labels.
  ['code is the labels layer', /\bcode is the labels layer\b/i],
  ['adding a language is a translation of widget strings', /\badding a new language is a translation of widget strings\b/i],
  ['that is the translation effort', /\bthat is the translation effort\b/i],
  // The old answer to «What is actually translated by hand?» began with the sentence-initial «About 150 short widget strings per locale» and named nothing else. Case-sensitive on
  // purpose: the new answer says «include about 150 short widget strings per locale» in the middle of its sentence.
  ['the answer «translated by hand» is the widget strings only', /\bAbout 150 short widget strings per locale\b/],
  // H-1, second pass (09.12, the coordinator's decision on FL-1209-7): the section «What still needs language-specific code?» closed its list with «Everything else is the model.» and the FAQ answer to the
  // same question began with the widget strings and the word lists as if they were all: the code also keeps a row of messages per locale (ui-presets.ts:52), a table of the forms of a time per language
  // (clock-forms.snapshot.ts:14) and a branch for English (label-translation.ts:121). The FAQ form is sentence-initial and case-sensitive: the new answer says «Language-specific code includes the per-locale widget strings ...».
  ['everything else is the model', /\bEverything else is the model\b/i],
  ['the FAQ answer lists the widget strings and the word lists as all the language-specific code', /\bThe per-locale widget strings and some word lists in the server code\b/],
  // H-1, third pass (09.12, code-review C-1 and C-3 of the round): the description of the post (meta, og:description, JSON-LD, the lede of the page and the card of the list) ended «Per language: strings and word lists.»
  // as a closed list of what is specific to a language, and the line on the confirmation copy said «it is just labels»; the code is wider (see the pass above), so both stay out of the build and of src/.
  ['the description lists the language-specific parts as strings and word lists', /\bPer language: strings and word lists\b/i],
  ['the confirmation copy is just labels', /\bit is just labels\b/i],
];

function offences(text: string): string[] {
  const out: string[] = [];
  for (const [name, re] of FORBIDDEN) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    for (const m of text.matchAll(g)) out.push(`${name}: «${m[0].trim()}»`);
  }
  return out;
}

const SHAPE = 'the shape of an email, phone number, date or time';

test('[R5] the checker catches every old form and lets the new sentences through', () => {
  for (const mutant of [
    '- Config-driven, not pattern-driven: no regex, no language switches',
    'No regex, no hardcoded patterns, no language switches.',
    'enrichment APIs, cascade-aware corrections, no hardcoded regex.',
    'No regex. No hardcoded patterns. The semantic decision layer is GPT',
    'The system never matches words like “airport” with regex.',
    'The model decides. Code orchestrates. No hardcoding.',
    'No regex. No language switches. No multi-turn state machine.',
    'There is no per-language codepath, no language-detection branch, and no regex grammar.',
    'one prompt template, no per-language code.',
    'No language has required a separate codepath.',
    'How does Typelessity serve 25 languages without a per-language codepath?',
    'Only the per-locale widget strings.',
    '**Bottom line:** the model is the language layer. Code is the labels layer.',
    'and we have not measured extraction quality per language. Adding a new language is a translation of widget strings. See how it works for the four phases.',
    'Typelessity keeps those in one TypeScript module per locale: about 150 short strings each, across 25 locales. That is the translation effort.',
    '**What is actually translated by hand?**\nAbout 150 short widget strings per locale — widget text, consent notice, review and error messages — in one TypeScript module per locale.',
    '- **Some word lists in the server code** — for example, the word "please" in all 25 languages.\n\nEverything else is the model.',
    '**What still needs language-specific code in Typelessity?**\nThe per-locale widget strings and some word lists in the server code, for example the word "please" in all 25 languages, so that it is not saved as a name.',
    'description: "The chat window comes in 25 languages; the assistant replies in the language you set and reads what customers write. Per language: strings and word lists."',
    '- **Confirmation copy** — per-locale strings for the review step. This *is* per-language, but it is just labels.',
  ]) assert.ok(offences(mutant).length > 0, `R5 does not catch «${mutant}»`);
  for (const legal of [
    `- Config-driven: the model fills in the fields from your configuration; code checks the values (${SHAPE}; the limits and patterns you set)`,
    `Code then checks the values: ${SHAPE}, and the limits and patterns set in the config.`,
    'The model decides. Code orchestrates.',
    'A per-language codepath is the wrong abstraction for this problem.',
    'What is the trap of per-language code?',
    'When per-language code is the right choice',
    'Latency and cost can absorb a slightly larger model than a regex.',
    'maintain a regex/grammar/intent set per locale.',
    'The server code adds some word lists in several languages and checks the shape of the values the model returns.',
    'no hardcoded relationships',
    'and we have not measured extraction quality per language. See how it works for the four phases.',
    'Typelessity keeps those in one TypeScript module per locale: about 150 short strings each, across 25 locales.',
    'The parts translated by hand include about 150 short widget strings per locale — widget text, consent notice, review and error messages — in one TypeScript module per locale, and some word lists in the server code (for example, the word "please").',
    'The summary at the top and the section on language detection no longer say that adding a language takes only translated widget strings, or that code holds only the labels.',
    'Most of the rest is the model.',
    'Language-specific code includes the per-locale widget strings and some word lists in the server code, for example the word "please" in all 25 languages, so that it is not saved as a name.',
    'description: "The chat window comes in 25 languages; the assistant replies in the language you set and reads what customers write."',
    '- **Confirmation copy** — per-locale strings for the review step. This is per-language text.',
    'The description of the post no longer lists the language-specific parts, and the line on the confirmation copy no longer calls it just labels.',
    'The closing line of the section on language-specific code is softened to "Most of the rest is the model", and the answer to "What still needs language-specific code in Typelessity?" now begins "Language-specific code includes", so neither reads as a complete list.',
  ]) assert.deepEqual(offences(legal), [], `R5 flags the legal form «${legal}»`);
});

let pages: Map<string, string>;
let sources: Map<string, string>;

before(() => {
  assert.ok(existsSync(DIST), `${DIST} missing — run \`npm run build\` before this check`);
  pages = new Map(
    walk(DIST)
      .filter((f) => f.endsWith('.html') || f.endsWith('.txt'))
      .filter((f) => !f.endsWith('3rdpartylicenses.txt'))
      .map((f) => [relative(DIST, f), readFileSync(f, 'utf8')] as const),
  );
  assert.ok(pages.size >= 20 && pages.has('how-it-works/index.html') && pages.has('faq/index.html') && pages.has('llms.txt'), `expected the prerendered site in ${DIST}, found ${pages.size} text files`);
  sources = new Map(
    walk(SRC)
      .filter((f) => /\.(ts|html|mdx)$/.test(f) && !/\.spec\.ts$/.test(f))
      .map((f) => [relative(SRC, f), readFileSync(f, 'utf8')] as const),
  );
  assert.ok(sources.has('app/pages/how-it-works/how-it-works.content.ts') && sources.has('app/pages/about/about-page.component.ts'), `expected src/ in ${SRC}`);
});

test('[R1] no page, post, llms file or structured data of the build says «no regex», «no hardcoded patterns», «no language switches» or «no per-language code»', () => {
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    // the raw bytes (meta, JSON-LD included) and what a reader sees: an entity in the middle of a phrase must not hide it
    for (const o of new Set([...offences(body), ...offences(visibleText(body))])) offenders.push(`${path}: ${o}`);
  }
  assert.deepEqual(offenders, [], 'the landing denies what the code of the product does: it checks values, keeps word lists in several languages and has a state machine');
});

test('[R2] no source of src/ (pages, posts, generated manifests) says it either', () => {
  const offenders: string[] = [];
  for (const [path, body] of sources) for (const o of offences(body)) offenders.push(`src/${path}: ${o}`);
  assert.deepEqual(offenders, [], 'a source file of the landing carries one of the old claims');
});

// ── R3: the new sentence ─────────────────────────────────────────────────────────────────────────
const count = (text: string, needle: string): number => text.split(needle).length - 1;
/** A reader does not see the case of a list item or the kind of quote marks: both are folded for the comparison. */
const fold = (text: string): string => text.replace(/[“”„]/g, '"').toLowerCase();

test(`[R3] seven slots say «${SHAPE}»: llms.txt, llms-full.txt, /about, /how-it-works (twice), /faq and the post single-gpt-call`, () => {
  const slots: ReadonlyArray<readonly [path: string, min: number]> = [
    ['llms.txt', 1],
    ['llms-full.txt', 1],
    ['about/index.html', 1],
    ['how-it-works/index.html', 2],
    ['faq/index.html', 1],
    ['blog/single-gpt-call/index.html', 1],
  ];
  const missing: string[] = [];
  for (const [path, min] of slots) {
    const body = pages.get(path);
    if (body === undefined) { missing.push(`${path}: the page is not in the build`); continue; }
    const n = count(visibleText(body), SHAPE);
    if (n < min) missing.push(`${path}: «${SHAPE}» ${n} time(s), expected at least ${min}`);
  }
  assert.deepEqual(missing, [], 'a slot of the new sentence is missing');
});

// ── R4: the language-specific part is named, the notes of the two posts ──────────────────────────
test('[R4] the post 25-languages-one-prompt and llms-full.txt name the word lists; both posts carry «Updated 2026-12-09 — what changed»', () => {
  const missing: string[] = [];
  const post = fold(visibleText(pages.get('blog/25-languages-one-prompt/index.html') ?? ''));
  const full = fold(visibleText(pages.get('llms-full.txt') ?? ''));
  const gpt = fold(visibleText(pages.get('blog/single-gpt-call/index.html') ?? ''));
  if (count(post, 'some word lists in the server code') < 2) missing.push('25-languages-one-prompt: «some word lists in the server code» fewer than two times (the list item and the FAQ answer)');
  if (!post.includes('the word "please" in all 25 languages')) missing.push('25-languages-one-prompt: the example «the word "please" in all 25 languages» is gone');
  if (!full.includes('some word lists in the server code')) missing.push('llms-full.txt: the line of the 25 languages does not name the word lists');
  if (!post.includes('updated 2026-12-09 — what changed')) missing.push('25-languages-one-prompt: the note «Updated 2026-12-09 — what changed» is missing');
  if (!gpt.includes('updated 2026-12-09 — what changed')) missing.push('single-gpt-call: the note «Updated 2026-12-09 — what changed» is missing');
  assert.deepEqual(missing, [], 'the replacement of the old claim is incomplete');
});
