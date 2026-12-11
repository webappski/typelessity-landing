import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';

// TYL-GOOGLE-TEXTS (10.12.2026): the texts that name the AI provider are true before AND after the switch to Google planned for 28.12.2026
// (founder 01.12: «Да, называем 28 декабря»). The words come from the card; the facts they state are READ from the other side of the seam (R67 п.3):
//   - ~/Projects/typelessity (or TY_PRODUCT_ROOT): the model names of OpenAI and of Vertex;
//   - ~/Projects/webappka/public/assets/legal/typelessity-ai-provider.md §4–§5 (or TY_PORTAL_ROOT): the Google entity, the endpoint, the cache, the 90 days.
// A missing source FAILS with a text, it never skips (FL-26). Run `npm run build` first. LANDING_DIST / LANDING_SRC / LANDING_PUBLIC point at copies (mutation run).
//
// A «block» is a paragraph, a list item, a heading, a table row (whole) of a built page, or a line of an llms file; a «clause» is a piece of a block up to
// «.» or «;». The rules sit on blocks and clauses, not on a whole page: a page has many places, and a neighbour must not satisfy the sentence that lost its half.

const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');
const PORTAL_ROOT = process.env['TY_PORTAL_ROOT'] ?? join(homedir(), 'Projects', 'webappka');
const DIST = process.env['LANDING_DIST'] ?? join(process.cwd(), 'dist', 'typelessity-landing', 'browser');
const SRC = process.env['LANDING_SRC'] ?? join(process.cwd(), 'src');
const PUBLIC = process.env['LANDING_PUBLIC'] ?? join(process.cwd(), 'public');

function source(root: string, rel: string, what: string): string {
  const file = join(root, rel);
  assert.ok(existsSync(file), `нет исходника ${what}: ${file}; задай TY_PRODUCT_ROOT / TY_PORTAL_ROOT или клонируй репозиторий`);
  return readFileSync(file, 'utf8');
}
const product = (rel: string) => source(PRODUCT_ROOT, rel, 'продукта');
const addendum = () => source(PORTAL_ROOT, 'public/assets/legal/typelessity-ai-provider.md', 'дописи о провайдере ИИ');
/** What the landing repeats from the addendum (R67 п.3), read once for С3 and С4: the Google entity, the hours of the cache, the days of a flagged request. */
function addendumFacts(): { doc: string; entity: string; hours: string; days: string } {
  const doc = addendum();
  const entity = doc.match(/\*\*(Google Cloud Poland Sp\. z o\.o\.)\*\*/)?.[1];
  const hours = doc.match(/deleted "no later than (\d+) hours after it's written"/)?.[1];
  const days = doc.match(/stored securely for up to (\d+) days/)?.[1];
  assert.ok(entity && hours && days, `the addendum no longer states the entity, the cache or the 90 days (${entity}, ${hours}, ${days}): re-derive the wording of the landing`);
  return { doc, entity: entity!, hours: hours!, days: days! };
}

/** every finding on its own line: node:test cuts a long diff */
const none = (found: string[], what: string) => assert.ok(found.length === 0, `${what} (${found.length}):\n${found.join('\n')}`);
const decode = (s: string) =>
  s.replace(/&#38;|&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&#8217;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#8209;/g, '-').replace(/&nbsp;|&#160;/g, ' ');
const oneLine = (s: string) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function walk(dir: string, keep: (path: string) => boolean): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) out.push(...walk(p, keep));
    else if (keep(p)) out.push(p);
  }
  return out;
}

/** the blocks of the <main> of a built page: every table row whole, then every block element */
function blocksOfPage(doc: string): string[] {
  const main = (doc.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '');
  // a table row stays whole: the leading «|» is what clausesOf reads as a row
  const rows = [...main.matchAll(/<tr\b[\s\S]*?<\/tr>/g)].map((m) => `| ${oneLine(m[0])}`);
  const rest = main
    .replace(/<tr\b[\s\S]*?<\/tr>/g, '\n')
    .replace(/<\/(?:p|li|h[1-6]|div|dd|dt|summary|blockquote|figcaption|caption|section|article|header|footer|ul|ol|table)>|<br\s*\/?>/gi, '$&\n');
  return [...rows, ...rest.split('\n').map(oneLine)].filter(Boolean);
}

/** the points of these abbreviations do not end a clause */
const ABBREVIATIONS = ['Sp. z o.o.', 'o.o.', 'Inc.', 'Ltd.', 'e.g.', 'i.e.', 'vs.', 'art.', 'm.in.', 'np.', 'tj.', 'ul.', ' r.'];
function clausesOf(block: string): string[] {
  if (block.startsWith('|')) return [block];
  let s = block.replace(/ /g, ' ');
  for (const a of ABBREVIATIONS) s = s.split(a).join(a.replace(/\./g, '․'));
  return s.split(/(?<=[.;])\s+/).map((c) => c.replace(/․/g, '.')).filter(Boolean);
}

interface Surface { name: string; blocks: string[] }
function surfaces(): Surface[] {
  assert.ok(existsSync(DIST), `${DIST} missing — run \`npm run build\` before this check`);
  const out: Surface[] = walk(DIST, (f) => f.endsWith('index.html'))
    .map((p) => ({ name: `dist/${relative(DIST, p)}`, blocks: blocksOfPage(readFileSync(p, 'utf8')) }));
  for (const f of readdirSync(DIST).filter((n) => /^llms.*\.txt$/.test(n))) {
    out.push({ name: `dist/${f}`, blocks: decode(readFileSync(join(DIST, f), 'utf8')).split('\n').map((l) => l.trim()).filter(Boolean) });
  }
  const gdpr = readFileSync(join(DIST, 'gdpr', 'index.html'), 'utf8');
  const description = decode(gdpr.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] ?? '');
  assert.ok(description, '/gdpr has no meta description');
  out.push({ name: 'dist/gdpr/index.html#description', blocks: [description] });
  return out;
}

// «US», never the «US» of «EU–US» (the Data Privacy Framework)
const UNITED_STATES = /(?<![\p{L}\p{N}–—-])USA?(?![\p{L}\p{N}])|United States|Stan\p{L}*\s+Zjednoczon\p{L}*/u;
const DATE = /(?:until|from) the switch planned for 28 December 2026|(?:do|od) przełączenia zaplanowanego na 28 grudnia 2026 roku/i;
const GOOGLE = /Google Cloud/;
const EUROPE = /\bEU\b|European Union|\bUE\b|Unii Europejskiej/;
/** «OpenAI is the recipient in the United States» */
const sendsToOpenAI = (clause: string): boolean => /OpenAI/.test(clause) && UNITED_STATES.test(clause);
// the surfaces that name OpenAI in the United States once the card is applied: each must still do it, or this guard has gone blind
const NAME_OPENAI_US: string[] = [
  'dist/index.html', 'dist/gdpr/index.html', 'dist/gdpr/index.html#description', 'dist/faq/index.html', 'dist/for-ai-agents/index.html',
  'dist/for-web-developers/index.html', 'dist/legal/security/index.html', 'dist/pl/index.html', 'dist/pl/dla-tworcow-stron/index.html',
  'dist/llms.txt', 'dist/llms-full.txt',
];
// What stays as it is, because it is true after the switch too (texts.md §4). Three kinds, each as narrow as it can be:
// 1. a block that states our wording on a dated day («as of 2026-12-09», «stan na 09.12.2026»): a snapshot;
const DATED = /(?:as of|stan(?:u)? na) (?:2026-12-09|09\.12\.2026)/i;
// 2. a «what changed» note older than this card: history. A note of 10.12.2026 or later is held like any text;
const isHistory = (block: string): boolean => (block.match(/^Updated (\d{4}-\d{2}-\d{2}) — what changed/)?.[1] ?? '9999') < '2026-12-10';
const living = (block: string): boolean => !DATED.test(block) && !isHistory(block);
// 3. what a competitor says about ITS OWN use of OpenAI: the page and the words of that vendor, and only a clause that does not speak of Typelessity or of us.
const VENDOR_FACTS: Array<[string, string]> = [
  ['dist/blog/typelessity-vs-famulor/', 'The region for live conversations and model requests depends'],
  ['dist/pl/blog/typelessity-vs-famulor/', 'The region for live conversations and model requests depends'],
  ['dist/blog/typelessity-vs-meetergo-mira/', 'Telnyx'],
  ['dist/pl/blog/typelessity-vs-meetergo-mira/', 'Telnyx'],
  ['dist/blog/typelessity-vs-sitespeakai/', 'DigitalOcean'],
  ['dist/pl/blog/typelessity-vs-sitespeakai/', 'SiteSpeakAI\'s infrastructure is currently hosted in the United States'],
  ['dist/blog/typelessity-vs-velaro/', 'Azure OpenAI for AI features'],
  ['dist/blog/typelessity-vs-velaro/', 'AI language model processing'],
];
const isVendorFact = (surface: string, block: string, clause: string): boolean =>
  VENDOR_FACTS.some(([page, words]) => surface.startsWith(page) && block.includes(words)) && !/Typelessity|nasz/i.test(clause);

/** the clauses of a block that send data to OpenAI in the United States and are ours to keep true */
const ourOpenAIClauses = (s: Surface, block: string): string[] => clausesOf(block).filter((c) => sendsToOpenAI(c) && !isVendorFact(s.name, block, c));
function openaiBlocks(s: Surface): string[] {
  return s.blocks.filter((b) => living(b) && ourOpenAIClauses(s, b).length > 0);
}

test('С1: every clause that names OpenAI in the United States says until which day (the switch planned for 28 December 2026)', () => {
  const failures: string[] = [];
  const named = new Set<string>();
  for (const s of surfaces()) {
    for (const b of openaiBlocks(s)) {
      named.add(s.name);
      for (const c of ourOpenAIClauses(s, b)) if (!DATE.test(c)) failures.push(`${s.name}: «${c.slice(0, 160)}»`);
    }
  }
  for (const must of NAME_OPENAI_US) if (!named.has(must)) failures.push(`${must} no longer names OpenAI in the United States: re-derive this guard`);
  none(failures, 'a clause says OpenAI processes in the US as if for good');
});

// the sentence of our own that says «OpenAI processes … in the US»: the sentence about Google stands next to it, in the same block
const OPENAI_PROCESSES = /OpenAI (?:processes|przetwarza)/;
const namesGoogleInEurope = (text: string): boolean => GOOGLE.test(text) && EUROPE.test(text);

test('С2: a surface that names OpenAI in the United States names Google Cloud in the EU; «OpenAI processes» says it in the same block', () => {
  const failures: string[] = [];
  for (const s of surfaces()) {
    const blocks = openaiBlocks(s);
    if (blocks.length === 0) continue;
    if (!namesGoogleInEurope(s.blocks.join('\n'))) failures.push(`${s.name}: the surface`);
    for (const b of blocks) {
      if (ourOpenAIClauses(s, b).some((c) => OPENAI_PROCESSES.test(c)) && !namesGoogleInEurope(b)) failures.push(`${s.name}: «${b.slice(0, 200)}»`);
    }
  }
  none(failures, 'OpenAI is named in the US and Google Cloud in the EU is not');
});

// С6 (F-4 / L-1 of the round of 11.12): on the Polish pages, «Google Cloud w UE» is the sentence that makes the claim stricter than Google's terms are; the long form (PF1) says
// «a warunki Google dopuszczają także inne kraje», and the short form (PF3) must say it too, as the English one does («Google’s terms also allow other countries»).
const GOOGLE_CLOUD_IN_UE = /Google Cloud(?:\s*\(Vertex AI\))?\s+w\s+UE/;
const OTHER_COUNTRIES = /dopuszczaj\p{L}*\s+(?:także|również)\s+inne\s+kraje/u;
// the Polish surfaces that say «Google Cloud w UE» once the card is applied: each must still do it, or this guard has gone blind
const NAME_GOOGLE_IN_UE_PL: string[] = [
  'dist/pl/index.html', 'dist/pl/blog/typelessity-vs-anny/index.html', 'dist/pl/blog/typelessity-vs-sitespeakai/index.html', 'dist/pl/blog/typelessity-vs-famulor/index.html',
];

test('С6: a Polish clause that says «Google Cloud w UE» says in the same clause that Google’s terms also allow other countries', () => {
  const failures: string[] = [];
  const named = new Set<string>();
  for (const s of surfaces().filter((x) => x.name.startsWith('dist/pl/'))) {
    for (const c of s.blocks.flatMap(clausesOf)) {
      if (!GOOGLE_CLOUD_IN_UE.test(c)) continue;
      named.add(s.name);
      if (!OTHER_COUNTRIES.test(c)) failures.push(`${s.name}: «${c.slice(0, 200)}»`);
    }
  }
  for (const must of NAME_GOOGLE_IN_UE_PL) if (!named.has(must)) failures.push(`${must} no longer says «Google Cloud w UE»: re-derive this guard`);
  none(failures, 'a Polish clause says Google Cloud in the EU and not that the terms allow other countries');
  // the rule itself, on samples: the short form without the caveat is caught, with it (in the parenthesis of PF3 and in the long form) it is not
  assert.ok(GOOGLE_CLOUD_IN_UE.test('a od przełączenia Google Cloud w UE.') && !OTHER_COUNTRIES.test('a od przełączenia Google Cloud w UE.'));
  assert.ok(OTHER_COUNTRIES.test('a od przełączenia Google Cloud w UE (warunki Google dopuszczają także inne kraje).'));
  assert.ok(OTHER_COUNTRIES.test('Google Cloud (Vertex AI) w UE, którego warunki dopuszczają także inne kraje'));
});

test('С3: where OpenAI’s 30 days stand, Google’s hours of the cache and days of a flagged request (the numbers of the addendum) stand on the same surface', () => {
  const { hours, days } = addendumFacts();
  const HOURS = new RegExp(`\\b${hours} (?:hours|godzin)\\b`);
  const DAYS = new RegExp(`\\b${days} (?:days|dni)\\b`);
  const failures: string[] = [];
  let seen = 0;
  for (const s of surfaces()) {
    const clauses = s.blocks.flatMap(clausesOf);
    if (!s.blocks.filter(living).flatMap(clausesOf).some((c) => /OpenAI/.test(c) && /\b30 (?:days|dni)\b/.test(c))) continue;
    seen += 1;
    if (!clauses.some((c) => /Google/.test(c) && HOURS.test(c))) failures.push(`${s.name} states OpenAI’s 30 days and not Google’s ${hours} hours`);
    if (!clauses.some((c) => /Google/.test(c) && DAYS.test(c))) failures.push(`${s.name} states OpenAI’s 30 days and not Google’s ${days} days`);
  }
  assert.ok(seen >= 7, `only ${seen} surfaces state OpenAI’s 30 days: re-derive this guard`);
  none(failures, 'a surface gives the retention of one provider and not of the other');
});

/** the models a surface names: where the OpenAI model stands, the Vertex model of the same step stands too */
function modelGaps(text: string, m: { chat: string; vertexChat: string; transcribe: string; vertexTranscribe: string }): string[] {
  const gaps: string[] = [];
  if (text.includes(`currently ${m.chat}`) && !text.includes(m.vertexChat)) gaps.push(`names «currently ${m.chat}» and not ${m.vertexChat}`);
  if (text.includes(m.transcribe) && !text.includes(m.vertexTranscribe)) gaps.push(`names ${m.transcribe} and not ${m.vertexTranscribe}`);
  return gaps;
}

function models() {
  const chat = product('packages/shared/src/utils/constants.ts').match(/DEFAULT_MODEL:\s*'([^']+)'/)?.[1];
  const transcribe = product('packages/api/src/lib/model-usage.ts').match(/TRANSCRIPTION_MODEL\s*=\s*'([^']+)'/)?.[1];
  const provider = product('packages/api/src/lib/ai-provider.ts');
  const vertexChat = provider.match(/export const VERTEX_CHAT_MODEL = '([^']+)'/)?.[1];
  const vertexTranscribe = provider.match(/export const VERTEX_TRANSCRIPTION_MODEL = '([^']+)'/)?.[1];
  assert.ok(chat && transcribe && vertexChat && vertexTranscribe, `the product changed its model constants (${chat}, ${transcribe}, ${vertexChat}, ${vertexTranscribe}): fix this guard`);
  return { chat: chat!, transcribe: transcribe!, vertexChat: vertexChat!, vertexTranscribe: vertexTranscribe! };
}

test('С4: the Google entity, the 24 hours, the 90 days are the ones of the addendum; the models are the ones of the product', () => {
  const { doc, entity, hours, days } = addendumFacts();
  assert.match(doc, /`eu` multi-region endpoint/, 'the addendum no longer names the eu multi-region endpoint: the landing says the EU');
  // the grounds (Sections 7.1 and 7.2 of the DPA as the addendum reads them, its Section 6): no third-country transfer between the Processor and Google Cloud Poland; Google's own transfers rest on the Data Privacy Framework and the 2021 clauses
  assert.match(doc, /there is no third-country transfer between them/, 'the addendum no longer says there is no transfer between the Processor and Google Cloud Poland: re-derive the table of /gdpr');
  assert.match(doc, /EU–US Data Privacy Framework for the United States, and the 2021 Standard Contractual Clauses/, 'the addendum no longer gives the grounds of Google’s own transfers: re-derive the table of /gdpr');
  const all = new Map(surfaces().map((s) => [s.name, s.blocks.join('\n').replace(/ /g, ' ')]));
  const gdpr = all.get('dist/gdpr/index.html')!;
  assert.ok(gdpr.includes(entity!), `/gdpr does not name ${entity}`);
  assert.ok(gdpr.includes(`up to ${hours} hours`), `/gdpr does not say «up to ${hours} hours»`);
  assert.ok(gdpr.includes(`up to ${days} days`), `/gdpr does not say «up to ${days} days»`);
  assert.ok(gdpr.includes('no transfer between Webappski and Google Cloud Poland'), '/gdpr does not say that there is no transfer between Webappski and Google Cloud Poland (the addendum does)');
  assert.ok(gdpr.includes('EU–US Data Privacy Framework for the United States and the 2021 Standard Contractual Clauses for other countries'), '/gdpr does not give the grounds of Google’s own transfers as the addendum does');
  // the Polish surface that names the entity names it as the addendum does
  const pl = all.get('dist/pl/dla-tworcow-stron/index.html')!;
  assert.ok(pl.includes(entity), `/pl/dla-tworcow-stron does not name ${entity}`);
  const m = models();
  const failures: string[] = [];
  let named = 0;
  for (const [name, text] of all) {
    const current = text.split('\n').filter(living).join('\n');
    if (current.includes(`currently ${m.chat}`) || current.includes(m.transcribe)) named += 1;
    for (const gap of modelGaps(current, m)) failures.push(`${name} ${gap}`);
  }
  assert.ok(named >= 5, `only ${named} surfaces name a model: re-derive this guard`);
  none(failures, 'a surface names the model of OpenAI and not the model of Google');
  // the rule itself, on a sample: a surface that carries another model name is caught
  assert.equal(modelGaps(`OpenAI (currently ${m.chat}) with ${m.transcribe}; Google (gemini-0.0 and gemini-0.0-transcribe)`, m).length, 2);
  assert.equal(modelGaps(`OpenAI (currently ${m.chat}) with ${m.transcribe}; Google ${m.vertexChat} and ${m.vertexTranscribe}`, m).length, 0);
});

// С5: the sentences that were true only while OpenAI was the one provider. A space is any space.
const OLD = [
  'Voice audio is never saved', 'The speech-to-text step keeps no copy.', 'Two providers process outside the EEA', 'through its own OpenAI account',
  'tells every visitor about the 30 days', 'OpenAI and Resend process in the US', 'OpenAI and Resend in the US with safeguards', 'GPT decides',
  'decision layer is GPT', 'GPT outage', 'GPT hallucinates', '→ GPT →', 'GPT reads', 'GPT extracts', 'The AI provider is OpenAI',
  'now with gpt-4o-mini-transcribe', 'today calls OpenAI', 'Typelessity calls today', 'transcribes voice today', 'The audio is not saved.',
  'GPT extraction call', 'własne konto w OpenAI',
];

test('С5: no OpenAI-only sentence is left in the build, in public/llms*.txt or in the sources', () => {
  const files = [
    ...walk(DIST, (f) => /\.(html|txt|js|json|xml)$/.test(f) && !f.endsWith('3rdpartylicenses.txt')),
    ...readdirSync(PUBLIC).filter((n) => /^llms.*\.txt$/.test(n)).map((n) => join(PUBLIC, n)),
    ...walk(SRC, (f) => /\.(ts|html|mdx)$/.test(f) && !/\.(spec|generated)\.ts$/.test(f)),
  ];
  assert.ok(files.some((f) => readFileSync(f, 'utf8').includes('OpenAI')), 'the scan found no «OpenAI» at all: it reads the wrong tree');
  const found: string[] = [];
  for (const f of files) {
    const text = decode(readFileSync(f, 'utf8')).replace(/\\u00a0|\\xa0| /g, ' ');
    for (const phrase of OLD) if (text.includes(phrase)) found.push(`${relative(process.cwd(), f)}: «${phrase}»`);
  }
  none(found, 'an old sentence is still there');
});
