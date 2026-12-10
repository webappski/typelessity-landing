import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { vendorQuote } from './claims-dictionary';
import { COMPARISON_PAIRS, EN_ARTICLE_COUNT } from './comparison-pairs';
import { unmarkName } from './name-mark';

// A45b (founder 2026-09-25). Two kinds of claim the engine and the terms do not back:
//  - support levels: the cards sold Email / Standard / Priority Support, and the terms define
//    none of them. Every tier now says the one thing that is true: «Support by email»;
//  - the blog named models and a voice engine the engine no longer calls (gpt-4.1-nano, Whisper —
//    it called gpt-5.4-mini and gpt-4o-mini-transcribe on 2026-09-25; the name of the conversation model is now READ from
//    the product, see «TYL-MODEL-LUNA-TEXT» below; typelessity constants.ts AI.DEFAULT_MODEL,
//    api/transcribe/route.ts), quoted latency percentiles and conversion results nobody measured,
//    and described voice mechanics the widget does not have (streamed audio, a Web Speech
//    fallback, a confidence prompt, per-clinic vocabulary in the transcription prompt).
// Plus three promises from the A45 list: an /agent endpoint «shipping Q3 2026» (the engine has
// no such route), a «full audit log per turn» and «GDPR-native».
//
// A45c (c8 2026-09-25/27): the Typelessity DPA forbids health data (GDPR Art. 9), so no page or
// post books medical care as an example — the enrichment example is an auto repair shop, the hero
// opens on a hair salon. hello@typelessity.com has no MX record, so contact is info@webappski.com.
// And the lines the engine (typelessity 15305e9) does not back: structured cost tracking, a cap of
// 5 enrichments, HMAC, a dev tenant, a calendar step, schemaVersion, a «Doctor reset» message,
// «twelve lines», a topological re-run, a DPA review turnaround, «42 verticals», 320 ms, one prompt
// template across the portfolio, and unmeasured voice-adoption and conversion claims.
//
// Reads what visitors and AI crawlers receive — prerendered HTML with its JSON-LD, the llms
// files, and every post the build emitted under blog/ (not a fixed list, so a new post is
// checked too). Run `npm run build` first.

const DIST = new URL('../dist/typelessity-landing/browser/', import.meta.url);

const PAGES = ['index.html', 'pricing/index.html', 'faq/index.html', 'for-ai-agents/index.html',
  'how-it-works/index.html', 'about/index.html', 'demo/index.html', 'llms.txt', 'llms-full.txt'];

// TYL-MODEL-LUNA-TEXT (18.11, FL-145 / FL-147; R67 п.3 — the seam). The name of the model the pages say they run on is READ from the
// code of the product (AI.DEFAULT_MODEL in packages/shared/src/utils/constants.ts of ~/Projects/typelessity, or TY_PRODUCT_ROOT), not
// typed in this file: a literal «currently gpt-5.4-mini» stayed green after the product moved to gpt-6-luna and would have kept the pages
// wrong after the release. A missing source FAILS with a text, it never skips (FL-26); it is read inside the tests, so a run with no clone
// of the product fails the tests that need the name and not «Support by email». The same reading as gdpr-facts.spec.ts (no shared module: 9 e2e files each declare their own).
const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');
function productModel(): string {
  const file = join(PRODUCT_ROOT, 'packages', 'shared', 'src', 'utils', 'constants.ts');
  assert.ok(existsSync(file), `нет исходника продукта: ${file}; задай TY_PRODUCT_ROOT или клонируй репозиторий`);
  const model = readFileSync(file, 'utf8').match(/DEFAULT_MODEL:\s*'([^']+)'/)?.[1];
  assert.ok(model, `the product has no DEFAULT_MODEL in ${file}`);
  return model;
}
const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A name of a GPT model; the dot and the dash only between letters and digits, so «gpt-4o-mini-transcribe.» at the end of a sentence is one name.
const MODEL_NAME = /gpt-\d[a-z0-9]*(?:[.-][a-z0-9]+)*/gi;
// An older name is history, not a claim, when the day it was true on stands right after it: «gpt-5.4-mini as of 2026-09-25».
const AS_OF = /^ as of \d{4}-\d{2}-\d{2}\b/;

// The vendor's own words that name a model, quoted in a comparison article between quotation marks («lists "All AI models (GPT-4 class)" on the Professional card»): the data of the pair's entry
// (quotedModelNames), cut out with vendorQuote, which knows the marks of a page, of a script and of JSON. Only these exact quotes, never «a quoted name»: the same name outside a quote, the quote
// with our own claim after it («… supports" Typelessity runs on GPT-4») and the name in another article stay red.
const VENDOR_QUOTES_NAMING_A_MODEL: readonly RegExp[] = COMPARISON_PAIRS.flatMap((p) => (p.quotedModelNames ?? []).map((q) => vendorQuote(q.words)));

/** The GPT model names in a body that are not the model the product runs on, not a transcription model, not a dated older name and not inside a quote of a vendor's own words. */
function staleModelNames(body: string, current: string, quotes: readonly RegExp[] = VENDOR_QUOTES_NAMING_A_MODEL): string[] {
  let text = body;
  for (const quote of quotes) text = text.replace(quote, ' ');
  const stale: string[] = [];
  for (const m of text.matchAll(MODEL_NAME)) {
    const name = m[0];
    if (name.toLowerCase() === current.toLowerCase() || /-transcribe$/i.test(name)) continue;
    if (AS_OF.test(text.slice(m.index! + name.length))) continue;
    stale.push(name);
  }
  return stale;
}

const BANNED: readonly RegExp[] = [
  // support levels
  /Standard Support/i, /Priority Support/i, /\bemail support\b/i, /support level/i,
  // models and the voice engine, in the present tense
  /gpt-4\.1-nano/i, /\b(uses|using|via|runs on) (OpenAI )?Whisper\b/i, /Whisper-based/i, /\(Whisper\)/,
  /Whisper is Typelessity/i, /Whisper adds/i,
  // latency and results nobody measured
  /\bp(50|95|99)\b/i, /Real User Monitoring/i, /tracked in production telemetry/i, /telemetry window/i,
  /production window/i, /pages? on-call/i, /in-house edge endpoint/i, /headroom/i,
  /(conversion|contract)[^.]{0,60}rose (sharply|significantly)/i, /conversion (was small|is small|rises)/i,
  // voice mechanics the widget does not have
  /Web Speech fallback/i, /streaming audio chunks/i, /did you mean/i, /initial_prompt/,
  // promises and mechanics without code behind them
  /Q3 2026/, /full audit log/i, /GDPR-native/i, /callable by autonomous agents/i, /minimal form path/i,
  /phantom extractions/i, /only committed if its name appears/i, /400.650.token/, /chrono-node/, /libphonenumber/,
  /_meta\.lang/, /messages\.\{locale\}\.json/,
  // setup time nobody measured, ours or a competitor's
  /<t[dh][^>]*>\s*Setup time\s*</, /same day, not after weeks/i, /config in a few hours/i,
];

const BANNED_A45C: readonly RegExp[] = [
  // medical examples
  /cardiolog/i, /GET \/doctors/i, /patientName|patient_name/, /dentist|dental|стоматолог/i, /MedBook/i,
  /Medical \(clinics\)/, /EU clinics/i, /Doctor reset/i,
  // the mailbox with no MX record, in either spelling
  /hello@typelessity|hello&#64;typelessity/i,
  // engine claims without code behind them
  /cost tracking/i, /up to 5 (enrichments )?per config/i, /enrichment_per_config_max/, /optional HMAC/i,
  /dev tenant/i, /synthetic-data/i, /Calendar event/i, /version-pinned/i, /directly from the browser/i,
  /Twelve lines/i, /topological/i, /depends_on/, /\/agent\/turn extracts/i,
  // numbers and promises nobody measured or signed
  /annual contract/i, /business-day/i, /\b42 vertical/i, /120 lines/i, /a day, not a sprint/i,
  /Typical setup time:/i, /config in 1 day/i, /\b320\s?ms\b/i, /\b800\s?ms\b/i, /one extraction prompt template/i,
  /adoption on mobile is significantly higher/i, /higher-converting/i, /consistently outperform/i,
  // no live deployments before 30.09; a booking shape the engine returns; no «travel» config
  /production vertical/i, /Production categor/, /\bUsed by\b/, /widely reported to outperform/i, /home services, travel/,
  /bk_a8f3e1/, /"submittedAt"/, /Stable JSON/i, /auto-detects/i,
  // email is a delivery mode too (c8 27.09): no list of the modes leaves it out
  /via webhook or REST/i,
];
// A45c: a compliance status is not ours to state on our own pages — the facts are (a post may quote
// the phrase as a reader's question, so this one is checked on pages only).
const BANNED_PAGES_A45C: readonly RegExp[] = [/GDPR-compliant/];


// The dated note and the truthful replacement each edited post must carry — so an empty page or
// a wrong path cannot pass the bans by accident.
const UPDATED = /Updated 2026-(?:09-2[57]|10-03) — what changed/;
const UPDATED_27 = /Updated 2026-09-27 — what changed/;
// A45e (c8 2026-10-03): the three comparison posts got a new dated note on top of the 09-27 one (the Pricing line).
const UPDATED_1003 = /Updated 2026-10-03 — what changed[\s\S]{0,1200}?Earlier, on 2026-09-27/;
const POST_TRUTH: Readonly<Record<string, readonly RegExp[]>> = {
  'whisper-vs-webspeech': [UPDATED, /gpt-4o-mini-transcribe/, /We have not measured/],
  // TYL-MODEL-LUNA-TEXT: «currently <the model>» is no longer typed here — POST_MODEL_NOW below reads the name from the product.
  'latency-budgets': [UPDATED, /a target, not a measurement/],
  '25-languages-one-prompt': [UPDATED_27, /GET \/mechanics\?service=brakes/],
  'single-gpt-call': [UPDATED_27, /brake_pads/],
  // A11 (2026-11-26): the ten-tool text keeps the dated notes (the 2026-10-03 one with the voice model) and no longer carries the advice «Not testing voice on mobile».
  'best-ai-booking-widgets-2026': [UPDATED_1003, /gpt-4o-mini-transcribe/],
  'cascade-corrections': [UPDATED_27, /Changing Service will also clear: Mechanic, Time slot/, /dependsOn/],
  'best-ai-booking-beauty-salons-2026': [UPDATED_1003, /gpt-4o-mini-transcribe/],
  'best-ai-booking-transfer-services-2026': [UPDATED_1003, /gpt-4o-mini-transcribe/],
  'pricing-ai-products': [UPDATED, /Starter €149/, /up to 50 booking requests a month/],
};

// TYL-MODEL-LUNA-TEXT. The posts that name the model of TODAY in their text say it with the name the product has now (the returning guard of
// the class «the old name as the model of today»; the guard itself is the scan of the whole build further down)…
const POST_MODEL_NOW: Readonly<Record<string, (model: string) => RegExp>> = {
  'latency-budgets': (m) => new RegExp(`currently ${reEscape(m)}`),
  '25-languages-one-prompt': (m) => new RegExp(`currently ${reEscape(m)}`),
  'single-gpt-call': (m) => new RegExp(`currently ${reEscape(m)}`),
  // A11 (2026-11-26): the comparison no longer names the model of today in its text (the point «Structured-output models … currently uses OpenAI's <model>» is gone with the five-tool text);
  // the whole-build scan below still reads every page for the old name as the model of today, and the dated history of this article is held by POST_MODEL_DATED.
};
// …and the seven posts whose «Updated» notes named the model of 2026-09-25 keep that name, with the day (history is not deleted, it is dated).
const POST_MODEL_DATED: readonly string[] = ['25-languages-one-prompt', 'latency-budgets', 'single-gpt-call', 'whisper-vs-webspeech',
  'best-ai-booking-beauty-salons-2026', 'best-ai-booking-transfer-services-2026', 'best-ai-booking-widgets-2026'];
const MODEL_AS_OF_0925 = /\(gpt-5\.4-mini as of 2026-09-25\)/;

const PAGE_TRUTH: Readonly<Record<string, readonly RegExp[]>> = {
  // L3: `/GET \/stylists/` is gone from this list. It was printed only by the hero demo (app-live-demo, the sample API call of its
  // first scenario), which the real widget replaced in the hero slot; the demo scenarios of L4 are held by the script scan below.
  // L4: «on model calls and on booking submission» (the retry line of the old pillars) moved to llms.txt below; «supported verticals
  // (configurations)» was printed by the old FAQ answer only and is on no page now (FINDINGS, L4 B1-notes).
  'index.html': [/mailto:info@webappski\.com/],
  'pricing/index.html': [/Customers speak or type their request/, /Support by email/, /contract terms agreed on request/],
  'faq/index.html': [/mailto:info@webappski\.com/, /There is no HMAC signature/, /Publishing a configuration is refused until the Typelessity DPA has been accepted in the Webappski portal/],
  'for-ai-agents/index.html': [/mailto:info@webappski\.com/, /is designed to take an intent like this/, /bookingResult/,
    /booking \| request/],
  // L10 (FL-32, D9): two answers left /faq with the L6 rewrite and lived on nowhere else in the checked set; the facts stay where the page says them.
  'how-it-works/index.html': [/Submit endpoint returns 502, 503 or 504/, /brake_pads/, /The model call is retried once/, /there is no separate form mode/],
  'blog/cascade-corrections/index.html': [/will also clear/],
  'about/index.html': [/mailto:info@webappski\.com/, /Typelessity and TypelessForm are separate codebases/],
  'llms.txt': [/Support is by email on every tier/, /health data is not permitted under the Typelessity DPA/, /on model calls and on booking submission/],
  'llms-full.txt': [/Up to 2,000 submissions\/month, up to 10 websites, support by email/,
    /Each business has its own configuration/],
};

async function read(path: string): Promise<string> {
  try {
    return await readFile(new URL(path, DIST), 'utf8');
  } catch {
    throw new Error(`dist/${path} missing — run \`npm run build\` before this check.`);
  }
}

async function posts(): Promise<string[]> {
  const entries = await readdir(new URL('blog/', DIST), { withFileTypes: true });
  return entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
}

function banned(path: string, body: string): void {
  for (const re of BANNED) assert.doesNotMatch(body, re, `${path} still says ${re}`);
  // TY-DEMO: /demo is scanned like the other pages, with one exception — the name MedBook, held on that page by the guard at the end of this file.
  for (const re of BANNED_A45C) {
    if (path === 'demo/index.html' && re.source === 'MedBook') continue;
    assert.doesNotMatch(body, re, `${path} still says ${re}`);
  }
}

// The home page shows compact tier cards without bullets; /pricing carries the full cards.
test('every tier card on /pricing says «Support by email»', async () => {
  const body = await read('pricing/index.html');
  const cards = body.match(/<li[^>]*>\s*Support by email\s*<\/li>/g) ?? [];
  assert.equal(cards.length, 4, `expected «Support by email» on all four tier cards, found ${cards.length}`);
});

for (const path of PAGES) {
  test(`${path}: no support level, old model, unmeasured latency or dated promise`, async () => {
    // TYL-NAME-NOTRANSLATE: the name stands inside its translate mark; a banned phrase must not hide behind it, a true one must still be found
    const body = unmarkName(await read(path));
    banned(path, body);
    for (const re of BANNED_PAGES_A45C) assert.doesNotMatch(body, re, `${path} still says ${re}`);
    for (const re of PAGE_TRUTH[path] ?? []) assert.match(body, re, `${path} lost the line ${re}`);
  });
}

test('every blog post the build emitted: no old model, unmeasured latency or missing mechanics', async () => {
  const slugs = await posts();
  assert.ok(slugs.length >= EN_ARTICLE_COUNT, `expected the ${EN_ARTICLE_COUNT} posts under dist/blog (the ten of L9 and the English pairs), found ${slugs.length}`);
  for (const slug of Object.keys(POST_TRUTH)) assert.ok(slugs.includes(slug), `dist/blog/${slug} missing`);
  const model = productModel();
  for (const slug of slugs) {
    const path = `blog/${slug}/index.html`;
    const body = unmarkName(await read(path));
    banned(path, body);
    for (const re of POST_TRUTH[slug] ?? []) assert.match(body, re, `${path} lost the line ${re}`);
    const now = POST_MODEL_NOW[slug]?.(model);
    if (now) assert.match(body, now, `${path} does not say it runs on ${model} (the model of the product, read from its code)`);
    if (POST_MODEL_DATED.includes(slug)) assert.match(body, MODEL_AS_OF_0925, `${path} lost the dated history «(gpt-5.4-mini as of 2026-09-25)»`);
  }
});

// TYL-MODEL-LUNA-TEXT: the class «a page, a file or a script names, as the model of today, a model the product does not run on». Not a list of
// files: every .html, .txt, .xml and .js the build emitted (the llms files, the JSON-LD tags of the posts, the chunk with the mock config of
// the demo), so a place nobody listed is caught too. The name is the one the product has in its code.
test('no page, llms file, sitemap or script of the build names a model of today other than the one the product runs on', async () => {
  const model = productModel();
  const all = (await readdir(DIST, { recursive: true })).filter((f) => /\.(html|txt|xml|js)$/.test(f)).sort();
  const naming: string[] = [];
  const problems: string[] = [];
  for (const f of all) {
    const body = await read(f);
    if (body.includes(model)) naming.push(f);
    for (const name of staleModelNames(body, model)) problems.push(`${f}: ${name}`);
  }
  assert.deepEqual(problems, [], `these files name a model that is not ${model} and carries no «as of <day>»`);
  // and the scan did not pass on nothing: the places that must say the model of the product do say it
  for (const f of ['llms.txt', 'llms-full.txt', 'for-ai-agents/index.html', 'faq/index.html']) {
    assert.ok(naming.includes(f), `${f} does not name ${model}, the model the product runs on — the guard would pass on nothing`);
  }
});

// Mutants of the guard above (a test that has not been seen to fail proves nothing): each is a text with one thing changed.
test('model guard mutants: an old name as the model of today is caught, a dated one and a transcription model are not', () => {
  const now = 'gpt-6-luna';
  const real = 'Tech: OpenAI (currently gpt-6-luna), voice by OpenAI gpt-4o-mini-transcribe. On 2026-09-25 (gpt-5.4-mini as of 2026-09-25) it was another.';
  assert.deepEqual(staleModelNames(real, now), [], 'the real text passes');
  // M1: the old name stands as the model of today — in a sentence, in a script, in a tag
  assert.deepEqual(staleModelNames(real.replace('currently gpt-6-luna', 'currently gpt-5.4-mini'), now), ['gpt-5.4-mini'], 'M1: in a sentence');
  assert.deepEqual(staleModelNames('ai:{model:"gpt-5.4-mini",temperature:.7}', now), ['gpt-5.4-mini'], 'M1: in a script');
  assert.deepEqual(staleModelNames('"keywords":"architecture, gpt-5.4-mini, conversion"', now), ['gpt-5.4-mini'], 'M1: in a tag');
  // M2: the dated older name is history, but only with a real day after it
  assert.deepEqual(staleModelNames(real.replace(' as of 2026-09-25)', ')'), now), ['gpt-5.4-mini'], 'M2: the day taken away');
  assert.deepEqual(staleModelNames(real.replace('as of 2026-09-25', 'as of recently'), now), ['gpt-5.4-mini'], 'M2: «as of» without a day');
  // the other names: a transcription model at the end of a sentence stays out, an unknown model does not
  assert.deepEqual(staleModelNames('Voice goes to OpenAI gpt-4o-mini-transcribe.', now), [], 'a transcription model at the end of a sentence');
  assert.deepEqual(staleModelNames('the conversation runs on gpt-0-mutant now', now), ['gpt-0-mutant'], 'an unknown model');
});

// Mutants of the vendor-quote exception (TYL pairs, 2026-11-26): the quotes of the vendors pass in every form a page or a script prints them; the same words with no marks, the quote with our
// own claim after it, a longer quote and the same name in another sentence do not.
// TYL-RED-FIX (06.12): the words are the DATA of the pairs (`quotedModelNames` of e2e/comparison-pairs.ts: the list the guard itself reads), not a copy typed here: b3fb413 took the Velaro record out of
// the data and the typed copy of it went red. One fixture of our own keeps the shape that the data does not have any more (brackets inside the words); it goes through the same function by the `quotes` parameter.
test('model guard mutants: a vendor quote that names a model passes in each form it is printed in; the names outside it, bare or beside our claim, are caught', () => {
  const now = 'gpt-6-luna';
  const dataQuotes = COMPARISON_PAIRS.flatMap((p) => (p.quotedModelNames ?? []).map((q) => q.words));
  assert.ok(dataQuotes.length > 0, 'no pair quotes a vendor that names a model: this test would mutate nothing');
  const FIXTURE = 'All AI models (GPT-4 class)';
  const cases: ReadonlyArray<{ readonly words: string; readonly stale: (body: string) => string[] }> = [
    ...dataQuotes.map((words) => ({ words, stale: (body: string) => staleModelNames(body, now) })),
    { words: FIXTURE, stale: (body: string) => staleModelNames(body, now, [vendorQuote(FIXTURE)]) },
  ];
  const forms = (words: string, open: string, close: string): string[] => [`${open}${words}${close}`, `&quot;${words}&quot;`, `\\"${words}\\"`, `"${words}"`];
  for (const { words, stale } of cases) {
    const names = words.match(MODEL_NAME) ?? [];
    assert.ok(names.length > 0, `«${words}» names no model: an entry that needs no cut is a stale entry`);
    // M3: the quote, in the marks of an English page, of an entity, of a double-quoted script string, of the Polish marks and of a chunk (the Polish marks as \u201E…\u201D)
    for (const [open, close] of [['"', '"'], ['„', '”']] as const) {
      for (const f of forms(words, open, close)) assert.deepEqual(stale(`The page lists ${f} on the card, and says no more.`), [], `M3: ${f}`);
    }
    assert.deepEqual(stale(`pisze: \\u201E${words}\\u201D. Polskiego nie wymienia.`), [], `M3: «${words}» in a chunk`);
    // M4: the same words with no marks, or with one mark only, name a model of today
    assert.deepEqual(stale(`The page lists ${words} on the card.`), names, `M4: «${words}» with no marks`);
    assert.deepEqual(stale(`The page lists "${words} on the card.`), names, `M4: «${words}» with no closing mark`);
    // M5: the quote, and after it our own claim with a name — the quote is cut out, the claim is not
    assert.deepEqual(stale(`lists "${words}" on the card. Typelessity runs on GPT-4.`), ['GPT-4'], `M5: «${words}» and our own claim in English`);
    assert.deepEqual(stale(`uczyć „${words}” i Typelessity działa na GPT-4.`), ['GPT-4'], `M5: «${words}» and our own claim in Polish`);
    assert.deepEqual(stale(`\\u201E${words}\\u201D Typelessity runs on gpt-5.4-mini.`), ['gpt-5.4-mini'], `M5: «${words}» in a chunk and our own claim`);
    // M6: a longer quote than the vendor's words, and another quote with the name
    assert.deepEqual(stale(`lists "${words} and GPT-5" on the card.`), [...names, 'GPT-5'], `M6: «${words}», a longer quote`);
    assert.deepEqual(stale(`lists "${words}" and also "GPT-4 class" models.`), ['GPT-4'], `M6: «${words}» and another quote with the name`);
  }
  // M6: the name in another article, and an unmarked GPT-4 on its own — no quote of any list reaches it
  assert.deepEqual(staleModelNames('Another article: the assistant uses GPT-4 class models.', now), ['GPT-4'], 'M6: the name in another article');
});

// A45c. The hero used to rotate five demos; only the first was prerendered, so the rest were checked in the scripts the build
// emitted. L3 (F3.3) removed that rotation — the hero holds the real widget now — but the test stays: it scans every script
// the build shipped, which is where the demo scenarios of L4 would be written, and a medical demo must not come back through them.
//
// TY-DEMO (25.10, founder: «a simple example; we do not give it to medical practices, we only show how well it copes with a complex
// task»): the /demo page names MedBook, as an example, and the lazy chunk of that page carries the name. So the ban on the NAME is narrowed,
// explicitly and in one place: MedBook may stand in the chunk of /demo (found by the selector inside it, not by its hashed file name) and in
// demo/index.html, and only together with the mark («Typelessity is not available to medical practices», «Do not enter real health data»).
// Everywhere else — every other script, every other page, the llms files, the sitemap — the name stays banned, and the medical SCENARIO
// (cardiology, GET /doctors, doctorGender) stays banned in every file, the /demo chunk included. The mark is held by the mutants below.
const MEDBOOK = /MedBook/i;
const DEMO_CHUNK = /app-demo-page/;
const MEDBOOK_MARK: readonly RegExp[] = [/Typelessity is not available to medical practices/, /Do not enter real health data/];
const MEDICAL_SCENARIO: readonly RegExp[] = [/cardiolog/i, /GET \/doctors/i, /doctorGender/];

/** What is wrong with the name MedBook in these scripts: it stands outside the chunk of /demo, or in that chunk without the whole mark. */
function medbookScriptProblems(files: ReadonlyArray<readonly [name: string, body: string]>): string[] {
  const problems: string[] = [];
  for (const [name, body] of files) {
    if (!MEDBOOK.test(body)) continue;
    if (!DEMO_CHUNK.test(body)) problems.push(`${name}: names MedBook outside the chunk of /demo`);
    else for (const re of MEDBOOK_MARK) if (!re.test(body)) problems.push(`${name}: names MedBook without ${re}`);
  }
  return problems;
}

/** The same for the prerendered /demo page: every <article> that names MedBook holds the whole mark inside it. */
function medbookCardProblems(html: string): string[] {
  const problems: string[] = [];
  for (const [card] of html.matchAll(/<article\b[\s\S]*?<\/article>/g)) {
    if (!MEDBOOK.test(card)) continue;
    for (const re of MEDBOOK_MARK) if (!re.test(card)) problems.push(`the MedBook card has no ${re}`);
  }
  return problems;
}

test('the emitted scripts: no medical scenario anywhere, MedBook only in the chunk of /demo and next to its mark', async () => {
  const files = (await readdir(DIST)).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 0, 'no scripts under dist/browser — run `npm run build` first');
  const scripts: Array<readonly [string, string]> = [];
  for (const f of files) {
    const body = await read(f);
    scripts.push([f, body]);
    for (const re of MEDICAL_SCENARIO) assert.doesNotMatch(body, re, `${f} still says ${re}`);
  }
  assert.deepEqual(medbookScriptProblems(scripts), []);
  assert.ok(scripts.some(([, b]) => DEMO_CHUNK.test(b) && MEDBOOK.test(b)), 'no script of /demo carries MedBook — the guard would pass on nothing');
});

test('MedBook outside /demo: no page, llms file or sitemap of the build names it, and /demo names it only inside its card with the mark', async () => {
  const all = (await readdir(DIST, { recursive: true })).filter((f) => /\.(html|txt|xml)$/.test(f)).sort();
  assert.ok(all.includes('demo/index.html'), 'dist has no demo/index.html');
  const named: string[] = [];
  for (const f of all) {
    const body = await read(f);
    if (MEDBOOK.test(body) && f !== 'demo/index.html') named.push(f);
  }
  assert.deepEqual(named, [], 'a file other than /demo names MedBook');
  const demo = await read('demo/index.html');
  assert.match(demo, MEDBOOK, '/demo no longer shows MedBook');
  assert.deepEqual(medbookCardProblems(unmarkName(demo)), []);
  // outside its card the name must not stand: the title, the description and the lead do not name it either
  assert.doesNotMatch(demo.replace(/<article\b[\s\S]*?<\/article>/g, ' '), MEDBOOK, 'MedBook stands on /demo outside a card');
});

// Mutants of the guard (a test that has not been seen to fail proves nothing): each is the chunk or the card of /demo with one thing taken away.
test('MedBook guard mutants: the mark taken out, or the name put into another chunk, is caught', () => {
  const chunk = 'selectors:[["app-demo-page"]],name:"MedBook",note:"Typelessity is not available to medical practices. This demo only shows how the widget copes. Do not enter real health data."';
  assert.deepEqual(medbookScriptProblems([['chunk-demo.js', chunk]]), [], 'the real chunk passes');
  assert.equal(medbookScriptProblems([['chunk-demo.js', chunk.replace('Typelessity is not available to medical practices.', '')]]).length, 1, 'the sentence «not available to medical practices» removed');
  assert.equal(medbookScriptProblems([['chunk-demo.js', chunk.replace('Do not enter real health data.', '')]]).length, 1, 'the sentence «Do not enter real health data» removed');
  assert.equal(medbookScriptProblems([['main.js', chunk.replace('app-demo-page', 'app-home')]]).length, 1, 'MedBook in a chunk that is not /demo');
  const card = '<article class="card"><h3>MedBook</h3><p>Typelessity is not available to medical practices. Do not enter real health data.</p></article>';
  assert.deepEqual(medbookCardProblems(card), [], 'the real card passes');
  assert.equal(medbookCardProblems(card.replace('Typelessity is not available to medical practices. ', '')).length, 1, 'the card without the first sentence');
  assert.equal(medbookCardProblems(card.replace(/<p>[\s\S]*<\/p>/, '')).length, 2, 'the card without the mark at all');
  // TYL-DEMO-LIVE: the card now carries the picture and the button of the demo site, so the name stands in the host, the link and the
  // screen-reader text as well — a card with those and without the mark is caught on the new shape too.
  const hybrid = '<article class="card card--site"><a class="card__shot" href="https://medbook-vue.netlify.app/"><span class="card__url">medbook-vue.netlify.app</span><img alt="" src="/demo/medbook.webp"></a>'
    + '<p>Typelessity is not available to medical practices. Do not enter real health data.</p><a class="btn" href="https://medbook-vue.netlify.app/">Open the demo site<span class="sr-only">MedBook (opens in a new tab)</span></a></article>';
  assert.deepEqual(medbookCardProblems(hybrid), [], 'the card with the picture and the button passes with its mark');
  assert.equal(medbookCardProblems(hybrid.replace(/<p>[\s\S]*?<\/p>/, '')).length, 2, 'the card with the host and the button of MedBook and no mark');
});
