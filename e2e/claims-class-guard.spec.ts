import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { EN } from '../src/app/i18n/translations.en';
import { COPY, copyB, type Assistant } from './free-pilot-copy';
import { EXPECTED_PAGES, RETIRED_TERMS } from './retired-industries';
import { CLAIM_CLASSES, countClaims, LANDING_LANGUAGES, pageKey, pairPages, vendorQuote, type ClaimCounts } from './claims-dictionary';
import { COMPARISON_PAIRS, EN_ARTICLE_COUNT, PL_ARTICLE_COUNT } from './comparison-pairs';

// A45e (c8 2026-10-03): the second CRO and promises/legal verdicts on the landing release found four classes
// the earlier guards (A45, A45c) did not reach, because those guards listed phrases instead of reading the class:
//   1. the pre-launch offer — «Custom Enterprise quote», «engineering-supported», «early adopters», an «SLA tier» —
//      survived in four blog posts and in /pricing's <title>, while enterprise-claims.spec.ts passed;
//   2. speed and setup time of OUR product without a measurement («under a minute», «Typical setup: 1 day»,
//      «30 seconds», «real-time») — the founder rule of 28.09: the class is every speed/latency/duration word,
//      not a list of phrases; what stays are configuration facts (timeouts, retention, notice periods) and a
//      figure that says it is a target;
//   3. invitations to health data (Art. 9) — an aesthetic-clinic page, a prenatal-yoga example with «second
//      trimester», «Allergy info preserved verbatim» — against the DPA §4.4 and the «medicine is demo only» rule;
//   4. features the engine does not have — photo upload, VIN lookup, price estimates, an /agent/turn node in the
//      turn diagram, phone «E.164 normalized», Session/Booking shapes that the API does not return.
// And one claim about other people's products: every competitor cell in the home comparison table is a quote
// from that vendor's page, or «—» (A56).
//
// This reads the bytes a visitor and an AI crawler receive — every prerendered page, the llms files, the sitemap
// and the JS bundle (the blog manifest is baked into it) — not the sources. Run `npm run build` first.

// LANDING_DIST points the guard at another copy of dist/typelessity-landing/browser (the mutation-sanity run
// feeds it a copy with the old claims put back; it must go red).
const DIST = process.env['LANDING_DIST']
  ? pathToFileURL(`${process.env['LANDING_DIST']}/`)
  : new URL('../dist/typelessity-landing/browser/', import.meta.url);
const SERVER_DIST = new URL('../server/', DIST);

async function walk(dir: URL, out: URL[] = []): Promise<URL[]> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) await walk(url, out);
    else out.push(url);
  }
  return out;
}

async function loadAll(root: URL, extensions: readonly string[]): Promise<Map<string, string>> {
  let files: URL[];
  try {
    files = await walk(root);
  } catch {
    throw new Error(`${root.pathname} missing — run \`npm run build\` before this check.`);
  }
  const map = new Map<string, string>();
  for (const f of files) {
    if (!extensions.some((e) => f.pathname.endsWith(e))) continue;
    if (f.pathname.endsWith('3rdpartylicenses.txt')) continue;
    map.set(f.pathname.slice(root.pathname.length), await readFile(f, 'utf8'));
  }
  return map;
}

/** What a reader sees: no scripts, styles or tags; entities decoded; the example conversations of an industry page cut out. */
function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<li[^>]*class="conv"[\s\S]*?<\/li>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ');
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);

let pages: Map<string, string>;
let everything: Map<string, string>;
let bundles: Map<string, string>;

before(async () => {
  everything = await loadAll(DIST, ['.html', '.txt', '.xml', '.js', '.json']);
  bundles = await loadAll(SERVER_DIST, ['.mjs', '.js', '.json']);
  pages = new Map([...everything].filter(([p]) => p.endsWith('.html') || p.endsWith('.txt')));
  assert.ok(pages.size >= EXPECTED_PAGES, `expected the prerendered site under dist/browser (at least ${EXPECTED_PAGES} text files), found ${pages.size}`);
});

// ── 1. the pre-launch offer ──────────────────────────────────────────────────────────────────────
// A class, not a list: any wording that sells a quote-only Enterprise, hands-on engineering, an early-adopter
// programme or an SLA tier. Every published tier has a price. There is no SLA: «no availability SLA in the standard terms yet;
// one becomes possible once the hosting plans support it» (DPA Appendix A(b), Terms §2.3; founder 2026-10-05 — an uptime
// commitment is never «agreed by contract, on request»).
const OLD_OFFER: readonly RegExp[] = [
  /Enterprise quote/i, /Custom Enterprise/i, /Enterprise \(custom\)/i, /engineering[- ]supported/i,
  /early[- ]adopters?/i, /\bSLA tier/i, /Pilot \(Free\)/i, /Pilot \(free\)/i, /Free pilot \+ Enterprise/i,
];

test('no page, llms file, sitemap or bundle sells the pre-launch offer', () => {
  const offenders: string[] = [];
  for (const [path, body] of [...everything, ...[...bundles].map(([p, b]) => [`server/${p}`, b] as const)]) {
    for (const re of OLD_OFFER) if (re.test(body)) offenders.push(`${path} ${re}`);
  }
  assert.deepEqual(offenders, [], 'the old offer is still published');
});

test('/pricing says all four published tiers in its title and description', () => {
  const html = pages.get('pricing/index.html')!;
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  for (const tier of ['Free Pilot', 'Starter', 'Pro', 'Enterprise']) {
    assert.ok(title.includes(tier) || description.includes(tier), `/pricing title and description never name ${tier}`);
  }
  assert.match(description, /€149/);
  assert.match(description, /€1,099/);
});

test('the four posts that carry a Pricing line name the published tiers', () => {
  for (const slug of ['best-ai-booking-widgets-2026', 'best-ai-booking-beauty-salons-2026', 'best-ai-booking-transfer-services-2026']) {
    const text = visibleText(pages.get(`blog/${slug}/index.html`)!);
    assert.match(text, /Four published tiers, each starting with the free pilot/, `${slug} lost its Pricing line`);
    assert.match(text, /Starter €149\/mo, Pro €369\/mo and Enterprise €1,099\/mo/, `${slug} does not name the tiers`);
  }
  const agents = visibleText(pages.get('blog/designing-for-ai-agents/index.html')!);
  assert.match(agents, /Free Pilot, Starter, Pro, Enterprise \(four published tiers\)/);
});

// The same class, in the words the pages used for it: an uptime commitment or SLA «agreed by/per contract» or «on request». The DPA
// (Appendix A(b)) says the processor gives no availability SLA and will not until the underlying plans support one; Terms §2.3
// says there is no uptime commitment. A named contact and volume above 6,000 submissions are still «by contract, on request».
const SLA_BY_CONTRACT: readonly RegExp[] = [
  /\b(?:uptime commitment|SLA)\b[^.;\n]{0,90}\b(?:by|per) contract/i,
  /\b(?:by|per) contract\b[^.;\n]{0,60}\b(?:uptime commitment|SLA)\b/i,
  /\buptime commitment\b[^.;\n]{0,60}\bon request/i,
];
// A table row is read cell by cell: the row «Uptime commitment (SLA) | None | By contract, on request» is the same promise,
// and the neighbouring row «Named contact person | — | By contract, on request» is not.
const SLA_TABLE_ROW = /Uptime commitment \(SLA\)\s*<\/td>\s*<td[^>]*>[^<]*<\/td>\s*<td[^>]*>\s*By contract/i;

test('no page, post or llms file offers an uptime commitment or SLA «by contract» or «on request»', () => {
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    const isHtml = path.endsWith('.html');
    // The end of a cell, item or paragraph ends the sentence: «None yet» in one cell must not run into «By contract» in the next row.
    const text = isHtml ? visibleText(body.replace(/<\/(?:td|th|tr|li|p)>/gi, '. ')) : body;
    for (const re of SLA_BY_CONTRACT) {
      const at = text.search(re);
      if (at >= 0) offenders.push(`${path}: ${re} — …${text.slice(Math.max(0, at - 50), at + 130).replace(/\s+/g, ' ')}…`);
    }
    if (isHtml && SLA_TABLE_ROW.test(body)) offenders.push(`${path}: the SLA row of the table says «By contract» for Enterprise`);
  }
  assert.deepEqual(offenders, []);
});

// ── 2. speed, latency and setup time of our product ──────────────────────────────────────────────
// Founder 28.09 (feedback_speed_claims_class_rule_not_list): any word about speed, latency or setup time of OUR
// product — fast / fastest / lightning / instant(ly) / quick(ly) / real-time / any duration — is in the class
// unless it is (a) a configuration fact (a timeout, a retention period, a notice period, a retry count),
// (b) a figure that says it is a target and not a measurement, (c) the reader's own scenario (a user's request in
// an example conversation, a salon service that takes an hour). The three forms of «real time» are one class.
const SPEED_WORD = /\b(fast(?:er|est)?|lightning|instant(?:ly)?|quick(?:ly)?|rapid(?:ly)?|speedy|blazing|real[- ]?time)\b/i;
// «a second call» and «a second, application-level encryption» are ordinals; a duration is a number of seconds,
// «a/one minute|hour|day|week», or «in/under/within/than a second».
const DURATION =
  /\b(\d+(?:[.,]\d+)?|two|three|four|five|ten|twenty|thirty)[ -]?(ms|milliseconds?|seconds?|minutes?|mins?|hours?|days?|weeks?)\b|\b(?:an?|one) (?:minute|hour|day|week)\b|\b(?:in|under|within|than|per|every) (?:an?|one) second\b|\bone[- ]second\b/i;
const CONFIG_FACT =
  /\b(deleted?|erase[sd]?|kept|keeps?|retain(?:ed)?|retention|removed|notif\w*|notice|breach|times? out|timeout|retr(?:y|ied|ies)|back-?off|abuse|working days|consent record|delivery log|a target|target,? not a measurement|budget|not measured|no number|do not quote|nobody measured|after two minutes|in advance|per minute|billed|a night|each night|every night|nightly|inactivity|no activity|72-hour)\b|\b10 ?s\b|\bup to \d+ new conversations in \d+ hours\b/i;

/**
 * Pages and files where durations of our product would be a claim: everything but the reader scenarios in blog posts. A post is an English article (`blog/<slug>`) or a Polish one (`pl/blog/<slug>`):
 * the Polish articles carry «18 min czytania» (the reading time of the head) and the trial lengths of the vendors they quote («7-day trial»), as the English ones do. The prefix `blog/` also
 * matched the English list page before and still does; the Polish hub `pl/index.html` is a page, not a post, and stays under the page rule.
 */
function isBlog(path: string): boolean {
  return /^(?:pl\/)?blog\//.test(path);
}

// TYL phase 3 pass 2 (ad-law delta-a R-05, R-12, 26.11): meetergo's webhook page opens with «Signed real-time notifications for bookings, …», and the English and the Polish meetergo articles quote that sentence of the vendor between
// quotation marks (vendorQuote: the exact words, in every mark a page prints). It says what meetergo's webhooks do, not how fast OUR product is. Only these exact words are cut out before the sentences are read; the same words with no
// marks, a longer quote, another speed word in a quote, and a claim of ours in or after the quote stay in the class.
// TYL phase 3 pass 3 (code-review CR-2, 26.11): the cut is the vendor's sentence on the vendor's pages, not the words wherever they stand: only on the two pages of the pair (`slug`, pairPages of its entry), and only where the vendor (`vendor`) is
// named in the same sentence before the quote and no name of our product (Typelessity, our, nasz) stands ANYWHERE in that sentence before the quote — not only after the vendor (pass 5, CR-2 remainder, 27.11): «Typelessity offers "Signed real-time …"»,
// «Typelessity offers, like meetergo, "…"» and «meetergo has webhooks and Typelessity offers "…"» are our claim around the vendor's words, and the same quote on the page of another pair is a copy that nobody has dated. The sentence is read from
// the text BEFORE the quote (the quote itself holds a full stop, so it is not split into sentences first).
// TYL-RED-FIX (06.12, the round of the batch): the Famulor pair quotes the vendor's demo form — «Fill in your details, and our AI representative will call you instantly.» — read on its widget page on 2026-12-05 (b3fb413). It says what Famulor's demo does, not how fast OUR
// product is; the entry is the same kind as meetergo's and carries the same mutants (the Famulor test below).
const VENDOR_SPEED_QUOTES: ReadonlyArray<{ readonly slug: string; readonly vendor: RegExp; readonly quote: RegExp }> = [
  { slug: 'typelessity-vs-meetergo-mira', vendor: /meetergo/gi, quote: vendorQuote('Signed real-time notifications for bookings, forms, e-signatures and client portals. From the Light plan, up to 6 webhooks per account.') },
  { slug: 'typelessity-vs-famulor', vendor: /famulor/gi, quote: vendorQuote('Fill in your details, and our AI representative will call you instantly.') },
];
const OUR_NAME = /Typelessity|\bour\b|\bnasz\w*/gi;

/** The index where the last match of `re` in `text` starts (-1 when there is none). */
const lastIndexOfMatch = (re: RegExp, text: string): number => [...text.matchAll(new RegExp(re.source, 'gi'))].reduce((at, m) => m.index!, -1);

/** The sentences of `text` in which a speed word describes the product (the quoted sentences of a vendor, listed above, are cut out first, on the pages of the vendor's pair). */
function speedOffenders(text: string, path?: string): string[] {
  let rest = text;
  const page = path === undefined ? undefined : pageKey(path);
  for (const q of VENDOR_SPEED_QUOTES) {
    const pair = COMPARISON_PAIRS.find((p) => p.slug === q.slug);
    if (!pair || page === undefined || !pairPages(pair).includes(page)) continue;
    const cuts = [...rest.matchAll(q.quote)].filter((m) => {
      const sentence = rest.slice(0, m.index!).split(/(?<=[.!?])\s+|\n+/).pop() ?? '';
      return lastIndexOfMatch(q.vendor, sentence) >= 0 && lastIndexOfMatch(OUR_NAME, sentence) < 0;
    });
    for (const m of cuts.reverse()) rest = `${rest.slice(0, m.index!)} ${rest.slice(m.index! + m[0].length)}`;
  }
  const out: string[] = [];
  for (const s of sentences(rest)) {
    if (!SPEED_WORD.test(s)) continue;
    // «Quick decision guide» is a heading for the reader; a product name such as FASTTRAK is a word-boundary miss.
    if (/Quick decision guide/i.test(s) && !SPEED_WORD.test(s.replace(/Quick decision guide/gi, ''))) continue;
    // The sentence that says the word is gone is not the claim ("«real-time» is no longer used"), nor is a «Where does the
    // 'Updated' note…» line: the Updated notes quote what was removed.
    if (/Updated \d{4}-\d{2}-\d{2} — what changed/i.test(s) || /no longer used|not as real-time|is gone/i.test(s)) continue;
    out.push(s);
  }
  return out;
}

test('no speed word describes the product anywhere — pages, posts, llms files', () => {
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    const text = path.endsWith('.html') ? visibleText(body) : body;
    for (const s of speedOffenders(text, path)) offenders.push(`${path}: ${s.slice(0, 160)}`);
  }
  assert.deepEqual(offenders, [], 'speed words describe the product');
});

test('the speed guard cuts out only the exact quoted sentence of meetergo, in every mark, on the pages of the meetergo pair and where meetergo is named before the quote and our product is not; the same words in any other form stay in the class', () => {
  const Q = 'Signed real-time notifications for bookings, forms, e-signatures and client portals. From the Light plan, up to 6 webhooks per account.';
  const MEETERGO_PAGES = ['blog/typelessity-vs-meetergo-mira/index.html', 'pl/blog/typelessity-vs-meetergo-mira/index.html', '/pl/blog/typelessity-vs-meetergo-mira', 'blog/typelessity-vs-meetergo-mira'];
  const cut = [
    `meetergo describes "${Q}", with events such as "booking created".`, `meetergo opisuje „${Q}”, między innymi dla zdarzenia „booking created”.`, `meetergo describes &quot;${Q}&quot;.`, `meetergo describes “${Q}”.`,
    // the sentences of the two real articles: the vendor's name, the page, the date, the verb; a quotation before it that ends in a full stop and a mark (no sentence break there)
    `its languages page says "Calendar, CRM and video stay in sync." meetergo's webhook page , read 2026-11-26, describes "${Q}", the events are listed.`,
    `Strona webhooków meetergo (odczyt 26.11.2026) opisuje „${Q}”, między innymi dla zdarzenia „booking created”.`,
  ];
  for (const page of MEETERGO_PAGES) for (const text of cut) assert.deepEqual(speedOffenders(text, page), [], `${page}: the exact quote is cut: ${text.slice(0, 60)}`);
  for (const [what, text, pages_] of [
    ['the same words with no marks', `meetergo describes ${Q}`, MEETERGO_PAGES],
    ['the quote and a claim of ours in the same sentence', `meetergo describes "${Q}" and Typelessity is real-time too.`, MEETERGO_PAGES],
    ['the quote and a claim of ours in the next sentence', `meetergo describes "${Q}". Typelessity sends real-time notifications.`, MEETERGO_PAGES],
    ['a longer quote', `meetergo describes "${Q} Typelessity does too."`, MEETERGO_PAGES],
    ['the first half of the sentence only', 'meetergo describes "Signed real-time notifications for bookings, forms, e-signatures and client portals."', MEETERGO_PAGES],
    ['another speed word in a quote of the vendor', 'meetergo describes "Instant notifications for bookings."', MEETERGO_PAGES],
    ['a claim about our widget', 'Our widget gives real-time notifications.', MEETERGO_PAGES],
    // CR-2 (code-review, 26.11): the exception is for the vendor's sentence on the pages of the pair, not for the words wherever they stand
    ['our claim around the quote: Typelessity offers the vendor\'s words', `Typelessity offers "${Q}"`, MEETERGO_PAGES],
    ['our claim around the quote, Polish', `Typelessity oferuje „${Q}”`, MEETERGO_PAGES],
    ['the vendor named first and the quote given to us', `meetergo has webhooks and Typelessity offers "${Q}"`, MEETERGO_PAGES],
    // CR-2 remainder (code-review, 27.11): our name BEFORE the vendor, in the same sentence, is our claim around the quote as much as our name after it
    ['our name first, the vendor named after it, the quote given to us', `Typelessity offers, like meetergo, "${Q}"`, MEETERGO_PAGES],
    ['our name first, the vendor named after it, Polish', `Typelessity oferuje, jak meetergo, „${Q}”`, MEETERGO_PAGES],
    ['our word first (our), the vendor named after it', `Our widget offers, like meetergo, "${Q}"`, MEETERGO_PAGES],
    ['our word first (nasz), the vendor named after it, Polish', `Nasz widget oferuje, jak meetergo, „${Q}”`, MEETERGO_PAGES],
    ['the vendor named in the sentence before only', `meetergo has a webhook page. It describes "${Q}"`, MEETERGO_PAGES],
    ['no vendor in the sentence', `The page describes "${Q}"`, MEETERGO_PAGES],
    ['the vendor\'s sentence on the page of another pair', `meetergo describes "${Q}"`, ['blog/typelessity-vs-velaro/index.html', 'pl/blog/typelessity-vs-acuity-scheduling/index.html', 'blog/best-ai-booking-widgets-2026/index.html', 'blog/typelessity-vs-meetergo-mira-2/index.html']],
    ['the vendor\'s sentence on a page that is no pair: the hub, a llms file, the home page', `meetergo describes "${Q}"`, ['pl/index.html', 'llms.txt', 'index.html', 'blog/index.html']],
  ] as ReadonlyArray<readonly [string, string, readonly string[]]>) {
    for (const page of pages_) assert.ok(speedOffenders(text, page).length > 0, `${what}: not counted on ${page}`);
    assert.ok(speedOffenders(text).length > 0, `${what}: not counted with no page`);
  }
});

test('the speed guard cuts out only the exact quoted sentence of Famulor, in every mark, on the pages of the Famulor pair and where Famulor is named before the quote and our product is not; the same words in any other form stay in the class', () => {
  const Q = 'Fill in your details, and our AI representative will call you instantly.';
  const FAMULOR_PAGES = ['blog/typelessity-vs-famulor/index.html', 'pl/blog/typelessity-vs-famulor/index.html', '/pl/blog/typelessity-vs-famulor', 'blog/typelessity-vs-famulor'];
  const cut = [
    // the sentence of the real article: the vendor's name, the day, the page, the verb, the quote with its full stop inside the marks, and the rest of the sentence
    `On 2026-12-05 the text of Famulor's widget feature page offered a demo as a phone call: "${Q}", with a verification code sent by SMS.`,
    `Famulor offers &quot;${Q}&quot;.`, `Famulor offers “${Q}”.`, `Famulor oferuje „${Q}”.`,
  ];
  for (const page of FAMULOR_PAGES) for (const text of cut) assert.deepEqual(speedOffenders(text, page), [], `${page}: the exact quote is cut: ${text.slice(0, 60)}`);
  for (const [what, text, pages_] of [
    ['the same words with no marks', `Famulor offers ${Q}`, FAMULOR_PAGES],
    ['the quote and a claim of ours in the same sentence', `Famulor offers "${Q}" and Typelessity answers instantly too.`, FAMULOR_PAGES],
    ['the quote and a claim of ours in the next sentence', `Famulor offers "${Q}". Typelessity answers instantly.`, FAMULOR_PAGES],
    ['our claim around the quote: Typelessity offers the vendor\'s words', `Typelessity offers "${Q}"`, FAMULOR_PAGES],
    ['our name first, the vendor named after it, the quote given to us', `Typelessity offers, like Famulor, "${Q}"`, FAMULOR_PAGES],
    ['a longer quote', `Famulor offers "${Q} Typelessity does too."`, FAMULOR_PAGES],
    ['the first half of the sentence only', 'Famulor offers "Fill in your details, and our AI representative will call you instantly"', FAMULOR_PAGES],
    ['another speed word in a quote of the vendor', 'Famulor offers "Fill in your details, and our AI representative will call you quickly."', FAMULOR_PAGES],
    ['the vendor named in the sentence before only', `Famulor has a demo form. It offers "${Q}"`, FAMULOR_PAGES],
    ['no vendor in the sentence', `The page offers "${Q}"`, FAMULOR_PAGES],
    ['the vendor\'s sentence on the page of another pair', `Famulor offers "${Q}"`, ['blog/typelessity-vs-velaro/index.html', 'pl/blog/typelessity-vs-acuity-scheduling/index.html', 'blog/best-ai-booking-widgets-2026/index.html', 'blog/typelessity-vs-meetergo-mira/index.html']],
    ['the vendor\'s sentence on a page that is no pair: the hub, a llms file, the home page', `Famulor offers "${Q}"`, ['pl/index.html', 'llms.txt', 'index.html', 'blog/index.html']],
  ] as ReadonlyArray<readonly [string, string, readonly string[]]>) {
    for (const page of pages_) assert.ok(speedOffenders(text, page).length > 0, `${what}: not counted on ${page}`);
    assert.ok(speedOffenders(text).length > 0, `${what}: not counted with no page`);
  }
});

// TYL phase 3 pass 4 (code-review CR-4, remainder, 26.11): the Polish pages are the hub (`pl/index.html`) and the eight articles (`pl/blog/<slug>/index.html`). The label of the reading time that the head of an article and the list of the hub print
// («18 min czytania», «171 min czytania łącznie») is a number of minutes of the READER, not a duration of our product: it is cut out before either duration rule reads a Polish page (the English one below as well: its `mins?\b` reads «18 min»).
const isPolish = (path: string): boolean => /^pl\/(?:index\.html|blog\/.+)$/.test(path);
const READING_TIME_PL = /\d+\s+min\s+czytania/giu;
const withoutReadingTime = (path: string, text: string): string => (isPolish(path) ? text.replace(READING_TIME_PL, ' ') : text);

function durationOffenders(files: Iterable<readonly [string, string]>): string[] {
  const offenders: string[] = [];
  for (const [path, body] of files) {
    if (isBlog(path) || path.endsWith('.xml')) continue; // posts: see the next test
    const text = withoutReadingTime(path, path.endsWith('.html') ? visibleText(body) : body);
    for (const s of sentences(text)) {
      if (!DURATION.test(s) || CONFIG_FACT.test(s)) continue;
      offenders.push(`${path}: ${s.slice(0, 160)}`);
    }
  }
  return offenders;
}

test('no duration describes how fast the product is or how long setup takes — pages and llms files', () => {
  assert.deepEqual(durationOffenders(pages), [], 'a duration of our product has no measurement or contract behind it');
});

// TYL-DAYLIMIT-PRICING (K4): the window of a tier limit («up to 20 new conversations in 24 hours») is a configuration fact of the product, like a retention period, not a speed
// or setup claim. The exemption is the narrow phrase and nothing wider: the same duration in a sentence about setup or replies is still an offender.
test('the window of a limit is a configuration fact; setup and reply times of the same length are not', () => {
  const page = (s: string): Array<readonly [string, string]> => [['pricing/index.html', `<main><p>${s}</p></main>`]];
  assert.deepEqual(durationOffenders(page('Up to 20 new conversations in 24 hours.')), []);
  for (const s of ['Set up in 24 hours.', 'Replies within a day.', 'Replies to new conversations in 2 hours.']) assert.equal(durationOffenders(page(s)).length, 1, `not an offender any more: ${s}`);
});

// L17 D4: the Webappski strip of the home page offers Webappski's work. Its texts have no duration (the old plaque's «30 days of work» needed an exemption in this
// guard, a fragile one: it matched the card's exact bytes; the exemption is gone and the whole of / is read like every other page). They are also held against the
// dictionary here, in every state, on purpose: «AI named Typelessity» is a decision of the founder (22.10) that stands close to class K3 («popularity and endorsement
// with no paying customers») though no pattern of K3 catches it — the last measurement of Typelessity (13.10) is 0 %. The risk goes to the judges of the round; nobody
// may make the dictionary catch the founder's words, or make a pattern that lets another claim of this kind through. What the guard does hold: the claim stands in the
// strip and nowhere else, so it cannot spread to the title, the description, the FAQ or a post by copy and paste.
const ASSISTANTS: readonly Assistant[] = ['ChatGPT', 'Claude', 'Gemini', 'Perplexity'];
const STRIP_TEXTS = [
  ...[COPY, ...ASSISTANTS.map(copyB)].flatMap((c) => [c.LINE1_LONG, c.LINE1_SHORT, c.LINE2_LONG, c.LINE2_SHORT]),
];

// WHAT THIS GUARD DOES NOT DO, written out (test-design F-3, 22.10): the dictionary counts nothing in the strip, and that is a BLIND SPOT, not a finding. «AI named Typelessity» is
// a claim of the class «popularity and endorsement» (K3) that no pattern of K3 catches, and the last measurement of Typelessity says 0 % (13.10, resources/typelessity/measure/
// 2026-10-13-day0: ChatGPT and Gemini, 0 of 96 answers name the brand). The founder ACCEPTED the risk on 22.10, in his words («принять риск! да!»), against the warning of the
// coordinator and the verdicts of the lawyer (L17-1) and the CRO. The expectation below is therefore a decision with a date, not a measurement of the strip's wording.
// REVIEW when a fresh measurement of Typelessity shows more than 0 %, or 14 days after the release of this strip, whichever is first: then the expectation is either kept by a new
// decision or replaced by a pattern that catches the claim. Nobody makes the dictionary catch these words to turn this red; nobody lets another claim of this class through.
const ACCEPTED_BY_FOUNDER_2026_10_22: ClaimCounts = {};

test('the Webappski strip: no duration and the counted claims of the dictionary are exactly the ones the founder accepted on 22.10, in every state (a, b × four assistants, long and short lines; the strip has no button since 10.12)', () => {
  for (const text of STRIP_TEXTS) {
    assert.deepEqual(countClaims(text), ACCEPTED_BY_FOUNDER_2026_10_22, `the dictionary counts a claim in the strip that the founder did not accept on 22.10: «${text}»`);
    assert.ok(!DURATION.test(text), `a duration in the strip: «${text}»`);
  }
  assert.ok(STRIP_TEXTS.length >= 20, 'the loop is not empty');
  assert.ok(!STRIP_TEXTS.some((t) => /TypelessForm/i.test(t)), 'the other product is not in the strip');
});

test('the founder\'s claim «AI named Typelessity» / «named us» stands only in the strip of the home page — no other page, no meta, no data, no post', () => {
  const claim = /\bAI named Typelessity\b|\b(?:Came from \w+\? It|\w+) named us\b/;
  const holders: string[] = [];
  for (const [path, body] of pages) {
    if (!claim.test(path.endsWith('.html') ? visibleText(body) : body)) continue;
    holders.push(path);
  }
  assert.deepEqual(holders, ['index.html'], 'the claim is on / and only on /');
  const html = pages.get('index.html')!;
  const aside = html.match(/<aside\b[^>]*data-testid="free-pilot-offer"[^>]*>[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.ok(aside, 'the strip is on /');
  const outside = visibleText(html.replace(aside, ' '));
  assert.ok(!claim.test(outside), 'the claim is outside the strip on /');
  // not in the places a crawler reads as the page's own voice: title, description, JSON-LD, Open Graph
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(!/named us|AI named/i.test(head), 'the claim is in the head of /');
  assert.ok(!/named us|AI named Typelessity/i.test([...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(' ')), 'the claim is in the JSON-LD of /');
});

test('posts: no duration of the product, no setup time, no «time to live» row', () => {
  const claims: readonly RegExp[] = [
    /under (?:a|one|\d+) (?:minute|second)s?/i, /in (?:a|one|\d+) (?:minute|second)s?\b/i, /Typical setup/i,
    /\b(?:1|one)[–-](?:2|two) days\b/i, /Time to live/i, /in a day\b/i, /within a day/i, /measured in weeks/i,
  ];
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    if (!isBlog(path)) continue;
    const text = visibleText(body);
    for (const re of claims) {
      const m = text.match(re);
      if (!m) continue;
      const at = text.indexOf(m[0]);
      const context = text.slice(Math.max(0, at - 90), at + 90);
      // The reader's own world (what a pilot costs a vendor, how long a competitor takes) is not our speed:
      // allow the two sentences the posts use about the category and the pilot, nothing else.
      if (/evaluate it in a minute|measured in weeks, not days|design rule is not|a target|budget/i.test(context)) continue;
      offenders.push(`${path}: ${re} — …${context}…`);
    }
  }
  assert.deepEqual(offenders, [], 'a post quotes a time for our product');
});

// TYL phase 3 pass 4 (code-review CR-4, remainder, 26.11; the decision of the coordinator, not reopened): the Polish mirror of the duration guard repeats the STRUCTURE of the English one. The English articles are read for NARROW phrases
// (the test above: `claims`), the English pages by the WIDE rule (`DURATION`, minus `CONFIG_FACT`). So the eight Polish articles are read for the narrow phrases below, each the Polish pair of an English entry (column `en`), and the Polish hub
// by the wide rule: a number and a unit of time, or «w minutę/godzinę/dzień», minus the reading-time label, minus a sentence that states a configuration fact (`CONFIG_FACT_PL`, the Polish reading of `CONFIG_FACT`).
// Why not the wide rule on the articles: the rule of the code-review verdict gave 29 hits in the articles (nine of them then), none of them our speed (the retention of OpenAI «do 30 dni», the trials of vendors «7 dni próby», the minutes included in a plan),
// and a hit-by-hit list of exceptions would be the list that the founder rule of 28.09 forbids.
// No context exception is carried over from the English test («evaluate it in a minute», «measured in weeks, not days», «a target», «budget»): none of those words stands in a Polish article, so there is nothing to except. A Polish article that needs
// one meets a red test and a decision, not a quiet pass.
const PL_BEFORE = '(?<![\\p{L}\\p{N}])';
const PL_AFTER = '(?![\\p{L}\\p{N}])';
const plRule = (sources: readonly string[]): RegExp => new RegExp(`${PL_BEFORE}(?:${sources.join('|')})${PL_AFTER}`, 'iu');

/** The narrow phrases of a Polish article: the Polish pair of each English entry of `claims` above, and the phrase of the verdict («trwa 5 min.»). `sample` is a sentence that THIS entry alone catches (a test below removes the entry and expects the sample green). */
const POST_DURATION_PL: ReadonlyArray<{ readonly en: string; readonly pl: string; readonly sample: string }> = [
  { en: 'under (a|one|N) (minute|second)s', pl: 'poniżej\\s+(?:minuty|sekundy|\\d+\\s+(?:sekund|minut)\\p{L}*)', sample: 'Odpowiedź przychodzi poniżej minuty.' },
  { en: 'in (a|one|N) (minute|second)s', pl: 'w\\s+(?:(?:jed\\p{L}+|\\d+)\\s+(?:minut|sekund)\\p{L}*|minutę|sekundę)', sample: 'Konfiguracja gotowa w 5 minut.' },
  { en: 'within a day (and the minute and the hour of the founder rule)', pl: 'w\\s+ciągu\\s+(?:minuty|godziny|dnia)', sample: 'Odpowiedź przychodzi w ciągu godziny.' },
  { en: 'in a day', pl: 'w\\s+jeden\\s+dzień', sample: 'Wdrożenie w jeden dzień.' },
  { en: 'Typical setup', pl: 'typowa\\s+konfiguracja', sample: 'Typowa konfiguracja jest krótka.' },
  { en: '1–2 days', pl: '(?:1|jeden)\\s?[–-]\\s?(?:2|dwa)\\s+dni\\p{L}*', sample: 'Wdrożenie po 1–2 dniach.' },
  { en: 'Time to live', pl: 'czas\\s+do\\s+uruchomienia', sample: 'Czas do uruchomienia: dwa tygodnie.' },
  { en: 'measured in weeks', pl: '(?:mierz|liczon)\\p{L}*\\s+w\\s+tygodniach', sample: 'Wdrożenie liczone w tygodniach.' },
  { en: '(the verdict: «trwa 5 min.»)', pl: 'trwa\\s+\\d+\\s+(?:sekund\\p{L}*|minut\\p{L}*|min\\.?)', sample: 'Konfiguracja trwa 5 min.' },
];

/** The wide rule of the Polish hub: the rule of the verdict (a number, an optional space or hyphen, a unit of time in every case: «5 minut», «30 sekund», «2 godzinach», «3 dni», «2 tygodnie», «5-minutowa»), the number words of the English `DURATION`, and «w minutę/godzinę/dzień/sekundę» (also «w jedną minutę»). */
const NUMBER_PL = '\\d+|dwa|dwie|trzy|cztery|pięć|dziesięć|dwadzieścia|trzydzieści';
const UNIT_PL = 'sekund\\p{L}*|minut\\p{L}*|min\\.?|godzin\\p{L}*|dni\\p{L}*|dzień|tygodn\\p{L}*';
const PAGE_DURATION_PL: readonly string[] = [`(?:${NUMBER_PL})[\\s-]?(?:${UNIT_PL})`, 'w\\s+(?:jed\\p{L}+\\s+)?(?:minutę|godzinę|dzień|sekundę)'];

/**
 * The Polish reading of `CONFIG_FACT`, and nothing wider (code-review F1, 27.11): the hub exempts a sentence about retention, deletion, a time limit or a retry, as the English guard does, and no other word. Every entry is the Polish pair of an entry
 * of the English `CONFIG_FACT` (`przechow*` = kept/retention, `usuwa*` and `usuni*` = deleted, `limit czasu` = timeout, `ponown* prób*` = retry); `en` is a sentence of that English fact, and the English guard itself must exempt it (the test reads
 * `DURATION` and `CONFIG_FACT`, not this list), so a word the English guard has no word for («próby», «próbn*», «wliczon*») cannot be added by copying one sample. A bare «ponownie» is no retry: it needs the word for a try after it («ponowna próba»,
 * «ponownie próbuje»). Each word has a sample that only it exempts.
 */
const CONFIG_FACT_PL: ReadonlyArray<{ readonly word: string; readonly sample: string; readonly en: string }> = [
  { word: 'przechow\\p{L}*', sample: 'OpenAI przechowuje treść rozmów do 30 dni.', en: 'Recordings are kept for 7 days by default.' },
  { word: 'usuwa\\p{L}*', sample: 'Rozmowy usuwamy po 30 dniach.', en: 'Conversations are deleted after 30 days.' },
  { word: 'usuni\\p{L}*', sample: 'Konto zostaje usunięte po 14 dniach.', en: 'The account is deleted after 14 days.' },
  { word: 'limit\\s+czasu', sample: 'Limit czasu odpowiedzi to 10 sekund.', en: 'Each call can take up to its timeout, 10 seconds by default.' },
  { word: 'ponown\\p{L}*\\s+prób\\p{L}*', sample: 'Po błędzie następuje ponowna próba po 5 minutach.', en: 'After an error a retry follows after 5 minutes.' },
];

interface PlDurationRules { readonly post: RegExp; readonly page: RegExp; readonly config: RegExp }
const PL_DURATION_RULES: PlDurationRules = { post: plRule(POST_DURATION_PL.map((e) => e.pl)), page: plRule(PAGE_DURATION_PL), config: plRule(CONFIG_FACT_PL.map((e) => e.word)) };

/**
 * What a Polish page says about time. An article: every place where a narrow phrase stands (the context of 60 characters on both sides). The hub: every sentence with a duration that does not state a configuration fact.
 * The text is the visible text of the built page with every spelling of a no-break space read as a space (the serializer prints `&nbsp;` after a one-letter word: «w&nbsp;minutę») and the reading-time label cut out.
 */
function polishDurationOffenders(path: string, html: string, rules: PlDurationRules = PL_DURATION_RULES): string[] {
  const text = withoutReadingTime(path, visibleText(html.replace(/&nbsp;|&#160;|&#xa0;/gi, ' ')));
  if (isBlog(path)) return [...text.matchAll(new RegExp(rules.post.source, 'giu'))].map((m) => `…${text.slice(Math.max(0, m.index! - 60), m.index! + m[0].length + 60)}…`);
  return sentences(text).filter((s) => rules.page.test(s) && !rules.config.test(s)).map((s) => s.slice(0, 160));
}

test('Polish pages: no duration of the product on the hub, no time for our product in an article (the mirror of the two English duration rules) — read from the built bytes', () => {
  const read: string[] = [];
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    if (!isPolish(path)) continue;
    read.push(path);
    for (const o of polishDurationOffenders(path, body)) offenders.push(`${path}: ${o}`);
  }
  assert.ok(read.includes('pl/index.html'), 'the hub is read');
  assert.equal(read.filter(isBlog).length, PL_ARTICLE_COUNT, 'every Polish article is read');
  assert.deepEqual(offenders, [], 'a duration or a time for our product stands on a Polish page');
});

test('Polish duration rules: every class has a case that is red and one that is not, every narrow phrase and every configuration word is needed, the reading-time label is no duration — and only on Polish pages', () => {
  const ARTICLE = 'pl/blog/typelessity-vs-velaro/index.html';
  const HUB = 'pl/index.html';
  const on = (path: string, text: string, rules?: PlDurationRules): string[] => polishDurationOffenders(path, `<main><p>${text}</p></main>`, rules);
  const nbsp = (text: string): string => text.replace(/ /g, '&nbsp;'); // the built page sets one after a one-letter word; here after every word, which the rules must read the same
  // the article: every narrow phrase, in a plain and in a no-break spelling, is red; the rule without that entry lets its sample through (the entry is needed), and the other entries do not catch it (the sample is its own)
  for (const e of POST_DURATION_PL) {
    assert.ok(on(ARTICLE, e.sample).length > 0, `article: not caught: ${e.sample}`);
    assert.ok(on(ARTICLE, nbsp(e.sample)).length > 0, `article: not caught in the no-break spelling: ${e.sample}`);
    const without = { ...PL_DURATION_RULES, post: plRule(POST_DURATION_PL.filter((x) => x !== e).map((x) => x.pl)) };
    assert.deepEqual(on(ARTICLE, e.sample, without), [], `article: another entry catches the sample of «${e.en}», so the entry is not shown to be needed: ${e.sample}`);
  }
  for (const bad of ['Konfiguracja trwa 5 min.', 'Konfiguracja trwa 30 sekund.', 'Start w minutę.', 'Start w sekundę.', 'Gotowe w jedną minutę.', 'Gotowe w 2 sekundy.', 'Odpowiedź w ciągu minuty.', 'Odpowiedź w ciągu dnia.', 'Odpowiedź poniżej 5 minut.', 'Wdrożenie w 1-2 dni.', 'Wdrożenie w jeden–dwa dni.'])
    assert.ok(on(ARTICLE, bad).length > 0, `article: not caught: ${bad}`);
  // the article: the words that are no time for our product stay green: the reading-time label, the trials, the retention, the minutes included in a plan, the estimate of a vendor in a quote, a word that only begins like a unit.
  // (A wide number-and-unit rule would be red on every one of them: the 29 hits of the verdict. A duration with no narrow phrase around it, «po 2 godzinach», is not read in an article, as in the English posts.)
  for (const ok of ['18 min czytania', '171 min czytania łącznie', 'Plan ma 7 dni próby bez karty.', 'OpenAI przechowuje treść rozmów do 30 dni w celu wykrywania nadużyć.', 'Acuity podaje 21 dni na usunięcie transkrypcji.', 'Plus: 100 minut i 3000 kredytów.',
    'Producent szacuje na „ca. 15 Minuten” (ok. 15 minut) przy osadzaniu czatu.', 'Famulor: „667 min incl.”', 'Wdrożenie po 2 godzinach.', 'To 5 minimalnych wymagań.', 'Ograniczenie czasu jest w ustawieniach.', 'Atypowa konfiguracja wymaga uwagi.'])
    assert.deepEqual(on(ARTICLE, ok), [], `article: a word that is no time for our product is caught: ${ok}`);

  // the hub: the wide rule, in every case of the unit, in the number words, in a plain and in a no-break spelling
  for (const bad of ['Konfiguracja trwa 5 min.', 'Konfiguracja trwa 5 minut.', 'Start w minutę.', 'Odpowiedź w 2 minuty.', 'Gotowe w 30 sekund.', 'Wdrożenie po 2 godzinach.', 'Obsługa w ciągu 3 dni.', 'Wdrożenie trwa 2 tygodnie.', 'Gotowe w godzinę.', 'Gotowe w jedną godzinę.', 'Gotowe w jeden dzień.',
    'Konfiguracja zajmuje 1,5 godziny.', 'Konfiguracja zajmuje pięć minut.', 'Wdrożenie trwa dwa dni.', 'To 5-minutowa konfiguracja.', 'Gotowe w 5 sekund.']) {
    assert.ok(on(HUB, bad).length > 0, `hub: not caught: ${bad}`);
    assert.ok(on(HUB, nbsp(bad)).length > 0, `hub: not caught in the no-break spelling: ${bad}`);
  }
  // the hub: the reading-time label, a configuration fact, a word that only begins like a unit, a price and a date stay green
  for (const ok of ['18 min czytania', '171 min czytania łącznie', ...CONFIG_FACT_PL.map((c) => c.sample), 'To 5 minimalnych wymagań.', 'Starter 149 € netto.', 'Aktualizacja z 26.11.2026 r.', 'Pn–Pt 9:00–16:00.'])
    assert.deepEqual(on(HUB, ok), [], `hub: a sentence that is no duration of the product is caught: ${ok}`);
  // each configuration word is needed: with the other words only, its sample is a duration; a configuration fact in one sentence does not cover a duration in the next
  for (const c of CONFIG_FACT_PL) {
    const without = { ...PL_DURATION_RULES, config: plRule(CONFIG_FACT_PL.filter((x) => x !== c).map((x) => x.word)) };
    assert.ok(on(HUB, c.sample, without).length > 0, `hub: the configuration word ${c.word} is not shown to be needed: ${c.sample}`);
  }
  assert.equal(on(HUB, 'OpenAI przechowuje treść rozmów do 30 dni. Konfiguracja trwa 5 min.').length, 1, 'a configuration fact exempts its own sentence only');
  // code-review F1 (27.11): the hub exempts what the English `CONFIG_FACT` exempts and nothing wider. Every word is the pair of an English fact that the English guard itself exempts (the oracle is its code: `DURATION` reads a duration in the
  // sentence, `CONFIG_FACT` exempts it); a trial, the minutes included in a plan and a bare «again» are no configuration fact on the hub, as «a 7-day trial» and «100 minutes included» are not in the English `CONFIG_FACT`
  for (const c of CONFIG_FACT_PL) assert.ok(DURATION.test(c.en) && CONFIG_FACT.test(c.en), `the English fact of the word ${c.word} is not one that the English guard exempts: ${c.en}`);
  for (const bad of ['Plan ma 7 dni próby.', 'Okres próbny trwa 14 dni.', 'Plan zawiera 100 minut wliczonych w cenę.', 'Czat jest wliczony w cenę i odpowiada w 2 minuty.', 'Po zmianie ustawień czat jest ponownie gotowy w 2 minuty.', 'Ponowna wiadomość przychodzi po 5 minutach.', 'Limit wiadomości wynosi 100 na 2 minuty.']) {
    assert.ok(on(HUB, bad).length > 0, `hub: a sentence with no English configuration fact is exempted: ${bad}`);
    assert.ok(on(HUB, nbsp(bad)).length > 0, `hub: not caught in the no-break spelling: ${bad}`);
  }
  // the retry is «ponowna próba» / «ponownie próbuje» (the word for the try after it, one space or a no-break space), in the case of the word
  for (const ok of ['Czat ponownie próbuje po 2 minutach.', 'Wykonujemy ponowną próbę po 5 minutach.', 'Ponowne próby trwają 2 minuty.']) {
    assert.deepEqual(on(HUB, ok), [], `hub: a retry is caught: ${ok}`);
    assert.deepEqual(on(HUB, nbsp(ok)), [], `hub: a retry is caught in the no-break spelling: ${ok}`);
  }
  // the structure of the mirror: the wide rule is for the hub only, the narrow phrases are for the articles only (the same sentence is read differently on the two kinds of page)
  assert.ok(on(HUB, 'Gotowe po 2 godzinach.').length > 0 && on(ARTICLE, 'Gotowe po 2 godzinach.').length === 0, 'the wide rule is on the hub and not in an article');
  assert.ok(on(ARTICLE, 'Typowa konfiguracja jest krótka.').length > 0 && on(HUB, 'Typowa konfiguracja jest krótka.').length === 0, 'the narrow phrases are in an article and not on the hub (as «Typical setup» is read in the English posts, not on the English pages)');
  // the reading-time label is no duration on a Polish page, for the English rule too; on an English page the same words stay a duration; which pages are Polish is decided by the path
  assert.deepEqual(durationOffenders([[HUB, '<main><p>18 min czytania</p></main>']]), [], 'the English rule reads the reading-time label of the Polish hub as a duration');
  assert.equal(durationOffenders([[HUB, '<main><p>Konfiguracja trwa 5 min.</p></main>']]).length, 1, 'the English rule still reads the Polish hub');
  assert.equal(durationOffenders([['index.html', '<main><p>18 min czytania</p></main>']]).length, 1, 'the reading-time cut-out is for Polish pages only');
  assert.deepEqual(['pl/index.html', 'pl/blog/a/index.html', 'index.html', 'blog/a/index.html', 'plan/index.html', 'pl/llms.txt'].map(isPolish), [true, true, false, false, false, false]);
});

test('«Many customers» is gone: no page counts customers it cannot show', () => {
  for (const [path, body] of pages) {
    assert.doesNotMatch(visibleText(body), /\bMany (?:customers|businesses|teams|companies) (?:use|run|rely|trust)/i, `${path} counts customers`);
  }
});

// ── 3. health data (Art. 9, DPA §4.4, «medicine is demo only») ───────────────────────────────────
// The only form the site may use for medicine is «not allowed». These are the words that INVITE the data:
// a clinical procedure, pregnancy, allergies, dietary needs — in a title, a field, an example or a proof point.
const HEALTH_INVITING = /\b(Botox|fillers?|prenatal|trimester|allerg\w*|dietary|vegan|vegetarian|procedure_interest|pre-care|aesthetic (?:&|and) cosmetic|cosmetic clinics?|aesthetic clinics?)\b/i;

test('no page, post, llms file or sitemap entry invites health data', () => {
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    const text = path.endsWith('.html') ? visibleText(body) : body;
    // The page for the clinics may not exist, so a link to it may not either.
    if (/beauty-aesthetic-clinics/.test(body)) offenders.push(`${path}: still names beauty-aesthetic-clinics`);
    for (const s of sentences(text)) {
      if (HEALTH_INVITING.test(s)) offenders.push(`${path}: ${s.slice(0, 140)}`);
    }
  }
  const sitemap = everything.get('sitemap.xml') ?? '';
  assert.doesNotMatch(sitemap, /beauty-aesthetic-clinics/, 'the sitemap still lists the clinics page');
  assert.deepEqual(offenders, [], 'a page invites health data');
});

test('no industry page is built: not the clinics page, not the hub, not the seven kept ones', () => {
  assert.deepEqual([...pages.keys()].filter((p) => p.startsWith('industries/')), [], 'dist still holds a page under industries/');
});

// L11 (2026-10-20, founder: «industries can be anything, so the site says it adapts to any business»): the home page has ONE block where
// the six cards of industries were. It names examples in plain text and links to no industry; its own words are held by home-page.spec.
test('the home page has the «any business» block with plain-text examples, and no industry card, link or heading', () => {
  const html = pages.get('index.html')!;
  const section = html.match(/<section[^>]*id="any-business"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
  assert.ok(section, 'no section#any-business on the home page');
  const examples = section.match(/<ul[^>]*class="bizlist"[\s\S]*?<\/ul>/)?.[0] ?? '';
  assert.ok(examples, 'the block has no list of examples');
  assert.doesNotMatch(examples, /<a[\s>]/, 'an example links somewhere: the examples are plain text');
  assert.match(visibleText(section), /any business that takes bookings/i);
  assert.doesNotMatch(html, /id="industries"|Built for\s+your industry|See the setup|href="\/industries/);
  assert.doesNotMatch(visibleText(html), /Configured for|All \d+ industries/);
});

// L1б: the 29 industries and 4 categories taken down must not be named on the pages that list or summarise the
// verticals. Case does not matter; the class is the names of the retired industries and categories plus the phrases
// that named them ('legal' alone is a fair word: «legal basis», «legal blockers»). L9 took the last one, the post
// best-ai-booking-widgets-2026 («legal practices, real estate»), off its list: the ten articles of L9, the English pair articles (e2e/comparison-pairs.ts) and the /blog list are guarded too.
const ARTICLE_PAGES = readdirSync(new URL('../src/assets/content/blog/', import.meta.url))
  .filter((f) => f.endsWith('.mdx')).map((f) => `blog/${f.replace(/\.mdx$/, '')}/index.html`).sort();
const RETIRED_GUARDED = ['index.html', 'faq/index.html', 'for-ai-agents/index.html', 'blog/index.html', ...ARTICLE_PAGES];

test('the home, FAQ, for-ai-agents, /blog and every English article (the ten of L9 and the pairs) name none of the retired industries or categories', () => {
  const offenders: string[] = [];
  for (const path of RETIRED_GUARDED) {
    const html = pages.get(path);
    assert.ok(html !== undefined, `${path} is not built`);
    const text = visibleText(html).toLowerCase();
    // the meta description is not visible text; it names the verticals too
    const meta = (html.match(/<meta[^>]+(?:name="description"|property="og:description")[^>]*>/gi) ?? []).join(' ').toLowerCase();
    for (const term of RETIRED_TERMS) if (text.includes(term) || meta.includes(term)) offenders.push(`${path}: «${term}»`);
  }
  assert.deepEqual(offenders, [], 'a retired industry or category is still named');
  assert.equal(ARTICLE_PAGES.length, EN_ARTICLE_COUNT, 'the blog holds a different number of articles than the ten of L9 and the English pairs of the list');
});

test('/gdpr says medicine only in the form «not allowed»', () => {
  const text = visibleText(pages.get('gdpr/index.html')!);
  assert.match(text, /The service refuses a configuration that declares the medical business type/);
  assert.doesNotMatch(text, /Medical example configurations are demos/i);
  assert.doesNotMatch(text, /we can apply for it/i, 'an offer to apply for Zero Data Retention that no contract makes');
  assert.doesNotMatch(text, /There is no self-service erasure or export endpoint/);
});

// ── 4. what the engine does not do ───────────────────────────────────────────────────────────────
const UNBUILT: readonly RegExp[] = [
  /photo upload/i, /image upload/i, /reference image/i, /image_attachment/, /photo_attachment/, /file upload/i,
  /VIN lookup/i, /inventory check/i, /first-class discount/i, /price estimat/i, /estimated price/i, /inline pric/i,
  /conflict-check/i, /KYC pre-questions/i, /emergency keyword/i, /emergency dispatcher/i, /trial-to-membership/i,
  /premium voice tone/i, /package upsell/i, /direct booking conversion/i, /handles 14 practice areas/i,
  /18 trade categories/i, /20\+ class types/i, /E\.164/, /we review customer-provided DPAs/i, /DPA review/i,
  /We absorb GPT cost/i, /unlimited bookings/i,
];

test('no page invents a capability the engine does not have', () => {
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    const text = path.endsWith('.html') ? visibleText(body) : body;
    for (const re of UNBUILT) if (re.test(text)) offenders.push(`${path} ${re}`);
  }
  assert.deepEqual(offenders, [], 'a page promises something the code does not do');
});

test('/how-it-works routes the turn through the Session API, not through an endpoint that is not built', () => {
  const text = visibleText(pages.get('how-it-works/index.html')!);
  assert.doesNotMatch(text, /\/agent\/turn/);
  assert.match(text, /Session API/);
  assert.doesNotMatch(text, /confirmed booking in under a minute/i);
});

test('llms-full.txt prints the Session and Booking shapes /for-ai-agents prints, and /for-ai-agents is honest about versions', () => {
  const full = pages.get('llms-full.txt')!;
  const agents = visibleText(pages.get('for-ai-agents/index.html')!);
  assert.match(full, /\*\*Session schema\.\*\* `\{ id, configId, state, extractedData, createdAt, updatedAt, bookingResult \}`/);
  assert.match(full, /\*\*Booking schema\.\*\* `\{ success, bookingId, outcome \}`/);
  assert.doesNotMatch(full, /submittedAt|_meta: \{ mf, correction \}|published and stable/);
  for (const field of ['"configId"', '"extractedData"', '"bookingResult"', '"success": true', '"outcome"']) {
    assert.ok(agents.includes(field), `/for-ai-agents lost ${field}`);
  }
  assert.doesNotMatch(agents, /schemas are stable/i);
});

// TY-INSTALL (founder 26.10): the embed is a web component, but never «two lines»: it works after the site's config is set up in the portal.
// The class «two lines without the config» is held by e2e/install-config-first.spec.ts (K1); this test holds the one feature line it replaced.
test('the structured data names the embed as the web component it is, after the config of the site', () => {
  const home = pages.get('index.html')!;
  assert.doesNotMatch(home, /One-line HTML or React embed/);
  assert.doesNotMatch(home, /Two-line HTML embed/);
  assert.match(home, /HTML embed \(web component\), after the site’s config is set up in the Webappski portal/);
});

// ── A56. competitor cells ────────────────────────────────────────────────────────────────────────
// The table of five vendors left the home page with L4 (card L4 §3): the facts about other vendors have one owner, the article
// best-ai-booking-widgets-2026 (L9). The cells the vendors' own pages contradicted (A56: Cal.com «EN-first», SimplyBook.me voice)
// went with the table and are not on any page now; this guard holds the home page to that.
test('the home page prints no vendor comparison: no table, no vendor name, none of the cells no vendor page backed (A56)', () => {
  const html = pages.get('index.html')!;
  const text = visibleText(html);
  assert.doesNotMatch(html, /<table\b/);
  // A11 (2026-11-26): the article owns the facts of nine tools now (the first six names are the older comparison's, the rest are new); `anny` is a whole word
  for (const vendor of ['Calendly', 'SimplyBook', 'Cal.ai', 'Cal.com', 'Botpress', 'NoForm', 'Famulor', 'SiteSpeak', 'Jotform', 'Housecall', 'meetergo', 'Acuity', 'Velaro']) {
    assert.ok(!text.includes(vendor), `the home page names ${vendor}`);
  }
  assert.doesNotMatch(text, /\banny\b/i, 'the home page names anny');
  for (const banned of ['EN-first', 'Custom build', 'Per voice config', 'Lead-qual only', 'Slot-pick page']) {
    assert.ok(!text.includes(banned), `the page still says «${banned}», which no vendor page backs`);
  }
});

test('posts: Typelessity is not named the leader on conversion or on time to deploy, and no description says «work the same day»', () => {
  const claims: readonly RegExp[] = [/\bconversion\s*→/i, /Time to a deployed/i, /customer-facing conversion/i, /work the same day/i];
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    if (!isBlog(path)) continue;
    // Both readings: «<strong>conversion</strong> → Typelessity» matches only in the visible text, and a post description sits in
    // <meta> and in the JSON-LD, which only the raw bytes carry.
    for (const text of [visibleText(body), body]) {
      for (const re of claims) {
        const at = text.search(re);
        if (at >= 0) offenders.push(`${path}: ${re} — …${text.slice(Math.max(0, at - 60), at + 90).replace(/\s+/g, ' ')}…`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

// ── L0 (18.10): the dictionary of words the site does not print — seo-lead §6 as classes K1–K14 ──────────
// The words live in e2e/claims-dictionary.ts. The llms files are held hard: 0 matches, in public/ and in dist.
// The built HTML is held by a ratchet, because the pages still carry these words until L4–L9 rewrite them:
// e2e/claims-dictionary-baseline.json lists {page: {class: count}}. A new page or class, or a higher count, is red
// (nothing new may appear); a LOWER count with the baseline not lowered is red too (the way ESLint reports
// unused suppressions, eslint.org/docs/latest/use/suppressions). CLAIMS_BASELINE=write creates the file once (it
// must not exist); CLAIMS_BASELINE=prune lowers counts and drops entries, and fails on any growth. A .txt path
// is never written to the baseline. L10 requires the baseline to be empty.
const BASELINE = new URL('./claims-dictionary-baseline.json', import.meta.url);
const PUBLIC_DIR = new URL('../public/', import.meta.url);

function describeCounts(c: ClaimCounts): string {
  return Object.entries(c).map(([k, n]) => `${k}×${n}`).join(' ');
}

test('dictionary: each class catches its mutants and lets its legal form through', () => {
  for (const c of CLAIM_CLASSES) {
    for (const m of c.mutants) assert.ok(countClaims(m)[c.id] > 0, `${c.id} (${c.name}) does not catch «${m}»`);
    assert.deepEqual(countClaims(c.legal), {}, `${c.id} (${c.name}) flags its own legal form «${c.legal}»`);
    // the words that a class lets through on one page only: legal there, counted with no page and on any other page (a bound entry that is read everywhere is red)
    for (const { page, text } of c.legalOn ?? []) {
      assert.deepEqual(countClaims(text, page), {}, `${c.id} (${c.name}) flags its legal form on ${page}: «${text}»`);
      assert.ok((countClaims(text)[c.id] ?? 0) > 0, `${c.id} (${c.name}): the form that is legal on ${page} is not counted with no page`);
      assert.ok((countClaims(text, `${page}-other`)[c.id] ?? 0) > 0, `${c.id} (${c.name}): the form that is legal on ${page} is not counted on another page`);
    }
  }
  assert.deepEqual(CLAIM_CLASSES.map((c) => c.id), Array.from({ length: 16 }, (_, i) => `K${i + 1}`));
});

test('dictionary: public/*.txt print none of the words — 0 matches, no ratchet', async () => {
  const txt = (await readdir(PUBLIC_DIR)).filter((n) => n.endsWith('.txt'));
  assert.ok(txt.includes('llms.txt') && txt.includes('llms-full.txt'), 'public/ lost an llms file');
  const offenders: string[] = [];
  for (const name of txt) {
    const found = countClaims(await readFile(new URL(name, PUBLIC_DIR), 'utf8'));
    if (Object.keys(found).length) offenders.push(`public/${name}: ${describeCounts(found)}`);
  }
  assert.deepEqual(offenders, [], 'a word of the dictionary is back in a public text file');
});

// TYL-F332-CLAIMS: the articles are read as sources too, not only as the built HTML: a post that carries the phrases is counted before the build.
test('dictionary: the raw .mdx articles print none of the words of K15 and K16 — 0 matches', async () => {
  const dir = new URL('../src/assets/content/blog/', import.meta.url);
  const offenders: string[] = [];
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.mdx'))) {
    const found = countClaims(await readFile(new URL(name, dir), 'utf8'));
    const hit = Object.fromEntries(Object.entries(found).filter(([k]) => k === 'K15' || k === 'K16'));
    if (Object.keys(hit).length) offenders.push(`blog/${name}: ${describeCounts(hit)}`);
  }
  assert.deepEqual(offenders, [], 'a number of model calls or «every field» is back in an article source');
});

// T3 (TYL-F332-CLAIMS): the true sentences are PRINTED, from the build (not public/), so a copy of the build with the sentence taken out goes red.
test('T3 the extra-call sentence and the fixed 10 s of option lists are printed where the old claims stood', () => {
  const EXTRA = 'An extra call can run when the visitor names a choice';
  const lacking = (paths: readonly string[], needle: string) =>
    paths.filter((p) => !(everything.get(p) ?? pages.get(p) ?? '').includes(needle));
  assert.deepEqual(lacking(['llms-full.txt', 'faq/index.html', 'how-it-works/index.html', 'blog/single-gpt-call/index.html'], EXTRA), [], 'the extra-call sentence is missing');
  assert.deepEqual(lacking(['llms-full.txt', 'for-ai-agents/index.html'], '(dynamicOptions): 10000, fixed'), [], 'the fixed 10 s of option lists is missing');
});

test('dictionary: the built .txt files print none of the words — 0 matches, no ratchet', () => {
  const offenders: string[] = [];
  let seen = 0;
  for (const [path, body] of everything) {
    if (!path.endsWith('.txt')) continue;
    seen++;
    const found = countClaims(body);
    if (Object.keys(found).length) offenders.push(`${path}: ${describeCounts(found)}`);
  }
  assert.ok(seen >= 3, `expected llms.txt, llms-full.txt and the IndexNow key in the build, saw ${seen} .txt files`);
  assert.deepEqual(offenders, [], 'a word of the dictionary is in a built .txt file');
});

test('dictionary: the built HTML only holds the words the baseline lists, and only as many', async () => {
  const current: Record<string, ClaimCounts> = {};
  for (const [path, body] of pages) {
    if (!path.endsWith('.html')) continue;
    const found = countClaims(body, path); // the page, so that the words a comparison pair leaves uncounted on its own pages (pageWords) are left only there
    if (Object.keys(found).length) current[path] = found;
  }
  const mode = process.env['CLAIMS_BASELINE'];
  const exists = existsSync(BASELINE);
  if (mode === 'write') {
    assert.ok(!exists, 'CLAIMS_BASELINE=write creates the baseline once; it exists — use CLAIMS_BASELINE=prune to lower it');
    await writeFile(BASELINE, JSON.stringify(current, null, 2) + '\n');
    return;
  }
  assert.ok(exists, 'e2e/claims-dictionary-baseline.json is missing');
  const baseline = JSON.parse(await readFile(BASELINE, 'utf8')) as Record<string, ClaimCounts>;
  assert.deepEqual(Object.keys(baseline).filter((p) => p.endsWith('.txt')), [], 'the baseline lists a .txt path — those are held at 0');
  const grew: string[] = [];
  const stale: string[] = [];
  for (const [path, found] of Object.entries(current)) {
    for (const [cls, n] of Object.entries(found)) {
      const allowed = baseline[path]?.[cls] ?? 0;
      if (n > allowed) grew.push(`${path} ${cls}: ${allowed} → ${n}`);
    }
  }
  for (const [path, counts] of Object.entries(baseline)) {
    for (const [cls, n] of Object.entries(counts)) {
      const now = current[path]?.[cls] ?? 0;
      if (now < n) stale.push(`${path} ${cls}: baseline ${n}, now ${now}`);
    }
  }
  if (mode === 'prune') {
    assert.deepEqual(grew, [], 'CLAIMS_BASELINE=prune only lowers; a word grew or appeared');
    await writeFile(BASELINE, JSON.stringify(current, null, 2) + '\n');
    return;
  }
  assert.deepEqual(grew, [], 'a word of the dictionary appeared or grew in the built HTML');
  assert.deepEqual(stale, [], 'the count went down — run CLAIMS_BASELINE=prune npx tsx --test e2e/claims-class-guard.spec.ts in the same commit');
});

// L4 (2026-10-20): the home page was the last page that carried words of the dictionary (its baseline entry was index.html: K1 12, K4 2, K5 7,
// K7 6, K8 1). It carries none now and the baseline is `{}`; this test says so by name, so that a word coming back to `/` is reported as the
// home page's, with the class and the count, and not only as «the count grew» of the ratchet.
test('dictionary: the home page prints none of the words — 0 matches in index.html, nothing is lent to it by the baseline', async () => {
  const baseline = JSON.parse(await readFile(BASELINE, 'utf8')) as Record<string, ClaimCounts>;
  assert.deepEqual(baseline, {}, 'the baseline lists a page again: L4 emptied it, L10 requires it empty');
  const found = countClaims(pages.get('index.html')!);
  assert.deepEqual(found, {}, `/ prints a word of the dictionary: ${describeCounts(found)}`);
});

// The footer line is on every page (and on the 404 shell). It names the language count from the code, not a
// literal: «25+» is a claim the dictionary refuses (K1), and a count that drifts from the 25 the chat window
// has would be the same claim by another number.
test('footer.tagline names the language count of the code, without «+»', () => {
  const tagline = EN['footer.tagline'];
  assert.deepEqual(countClaims(tagline), {});
  assert.ok(tagline.includes(`${LANDING_LANGUAGES.length} languages`), `no «${LANDING_LANGUAGES.length} languages» in «${tagline}»`);
  assert.ok(!tagline.includes('+'), `a «+» in «${tagline}»`);
});

// ── L10 (2026-10-20) ─────────────────────────────────────────────────────────────────────────────────────────
// (а) The ratchet and the dictionary read the whole page. A page puts its words into the title, the H1 and the description (L11: the seven industry pages are gone, the home page remains),
// where a search result and an AI answer read them first; those three get a named check, with the slug in the report, so that a word coming
// back to a page head is not found only as «the count grew». The outcome words are the ones the industry pages' spec banned in the body (L8): a head
// that says «booked» or «scheduled» tells the visitor an outcome the widget does not give (it sends a request).
const HEAD_OUTCOME_WORDS = /\bbook(s|ed)?\b|\bscheduled\b|—\s*done\b|configured for/gi;

function headOf(html: string): string {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, ' ') ?? '';
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  return [title, h1, description].join(' ¶ ');
}

test('L10(а) the title, the H1 and the description of the home page carry no word of the dictionary and no outcome word', () => {
  const offenders: string[] = [];
  for (const slug of ['home']) {
    const html = pages.get('index.html');
    assert.ok(html, 'index.html is not in the build');
    const head = headOf(html);
    assert.ok(head.split(' ¶ ').every((part) => part.trim().length > 0), `${slug}: the title, the H1 or the description is empty — ${head}`);
    const found = countClaims(head);
    if (Object.keys(found).length) offenders.push(`${slug}: ${describeCounts(found)} — ${head.slice(0, 120)}`);
    const outcomes = head.match(HEAD_OUTCOME_WORDS) ?? [];
    if (outcomes.length) offenders.push(`${slug}: outcome word ${JSON.stringify(outcomes)} — ${head.slice(0, 120)}`);
  }
  assert.deepEqual(offenders, [], 'a page head says what the widget does not do');
});

// (б) The working notes of the mock-up and its own frame name. K14 holds them in the text of the pages; this reads EVERY file of the build,
// the JS bundles included (a string of the demo or a template travels in a chunk, not in a page). `prototype` is not in this list: in JS it
// is `Element.prototype`.
const MOCK_LABELS: readonly RegExp[] = [/Mock note/i, /Portal screenshot goes here/i, /Thin template/i, /the server answers 404/i, /widget-states/i];

test('L10(б) no file of the build — html, txt, xml, json, js — carries a working note or a frame name of the mock-up', () => {
  const offenders: string[] = [];
  for (const [path, body] of everything) for (const re of MOCK_LABELS) if (re.test(body)) offenders.push(`${path} ${re}`);
  assert.ok(everything.size > EXPECTED_PAGES, 'the scan read the build (a scan of nothing proves nothing)');
  assert.ok([...everything.keys()].some((p) => p.endsWith('.js')), 'the scan reads the JS bundles too');
  assert.deepEqual(offenders, [], 'a mock-up label reached the build');
});

// The footer line of the code is the line of every page: the tagline of the translation file is printed as it is, and the dictionary class
// «chat in N languages» is in K1 (the self-check above holds it with a mutant).
test('L10 the footer tagline is on every prerendered page and on the 404 shell as the code has it, and says «The chat window comes in N languages»', () => {
  const tagline = EN['footer.tagline'];
  assert.match(tagline, new RegExp(`The chat window comes in ${LANDING_LANGUAGES.length} languages`), 'the tagline does not say that the chat WINDOW comes in 25 languages');
  const html404 = [...everything].filter(([p]) => p.endsWith('404.html')).map(([, b]) => b);
  assert.ok(html404.length >= 1, 'the 404 shell is not in the build');
  const missing = [...pages].filter(([p]) => p.endsWith('index.html') || p.endsWith('404.html')).filter(([, b]) => !b.includes(tagline.replace(/&/g, '&amp;'))).map(([p]) => p);
  assert.deepEqual(missing, [], 'pages whose footer does not print the tagline of the code');
});
