import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import matter from 'gray-matter';
import { ANY_VENDOR, BASE_EN_ARTICLES, EN_ARTICLE_COUNT, EN_PAIRS, foreignVendors } from './comparison-pairs';
import { PERCENT_FIGURE, withoutVendorPercents } from './claims-dictionary';
import { blogSignupUrl } from '../src/app/pages/blog/blog-data';
import { unmarkName } from './name-mark';

// L9 (2026-10-20, card «Таблица стражей», classes а–з): the ten articles and the /blog list as a reader and a crawler receive
// them, read from the built bytes (`npm run build` first). LANDING_DIST points it at another copy of dist/typelessity-landing/browser
// (the mutation run feeds it a copy with one defect put back; it must go red). Expected texts are the literals below, not the data the
// build was made from. The vendor facts of the comparison are the figures of the ten-tool text of A11 (2026-11-26: each read from the vendor's own public pages
// on 2026-11-24…26, every quotation checked by the strategist, pending-review/2026-11-26/ty-a11-pass2/REPORT.md), written here as literals on purpose: a price that
// drifts from the vendor's page goes red. Before A11 the same guard held the figures of the five-tool text (checked 2026-10-15); they are listed below as figures that must be gone.
// TYL pairs (2026-11-26): the articles are the ten of L9 and one more for each English pair of e2e/comparison-pairs.ts (its title and description are literals of that entry, held against the
// file by src/app/lib/comparison-pairs.spec.ts). The rules of the ten stay as they were; a pair is held by the same rules, and by one of its own: it names its own vendor and no other.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = join(ROOT, 'src', 'assets', 'content', 'blog');

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** (а) the pairs: literals, title WITHOUT the « — Typelessity» suffix. The ten articles of L9 first, then one row for each English pair of the list. */
const BASE_PAGES: ReadonlyArray<readonly [slug: string, title: string, description: string]> = [
  ['best-ai-booking-widgets-2026', 'AI booking widgets to embed, 2026: one is ours', 'Nine AI booking tools, seven compared from their own public pages: which can sit on your site, take text and voice and send the request to your own system.'],
  ['best-ai-booking-beauty-salons-2026', 'AI booking widgets for beauty salons, compared', 'What a hair or beauty salon needs from online booking, how booking platforms differ from a booking chat on your own site, and what to ask each vendor.'],
  ['best-ai-booking-transfer-services-2026', 'AI booking widget for transfer services 2026', 'What a chauffeur or airport-transfer company needs from online booking, and how dispatch platforms differ from a booking chat on its own site.'],
  ['pricing-ai-products', 'Pricing an AI product: why our pilot is free', 'Free pilot with no time limit (50 booking requests a month), then Starter €149, Pro €369 and Enterprise €1,099 a month: our reasoning and its limits.'],
  ['latency-budgets', 'A one-second latency target for AI booking', 'How Typelessity plans a one-second booking turn: model call, enrichment, render. A target, not a measurement: what is built and what is not.'],
  ['designing-for-ai-agents', 'What typelessity.com publishes for AI agents', 'JSON-LD, llms.txt and the /for-ai-agents page: what each one says about Typelessity, what it is for, and what no AI engine has promised us.'],
  ['whisper-vs-webspeech', 'Whisper vs Web Speech API for booking voice', 'Typelessity transcribes booking voice on its server, not in the browser: OpenAI until the switch planned for 28 December 2026, then Google.'],
  ['25-languages-one-prompt', '25 interface languages, one booking prompt', 'The chat window comes in 25 languages; the assistant replies in the language you set and reads what customers write.'],
  ['single-gpt-call', 'Replacing a booking form with one sentence', "One model call reads the customer's whole sentence and fills the details it states; the chat asks for the rest. When an extra call runs, and the limits."],
  ['cascade-corrections', 'Cascade corrections in conversational booking', 'When a customer changes one detail mid-booking, the details that depended on it must be cleared. How Typelessity tracks this and asks first.'],
  // TYL-VIDEO-ARTICLE (03.12): the article about the comparison video.
  ['which-booking-widget-for-your-website-2026', 'Which booking widget for your website in 2026?', 'Four kinds of booking tools for a website, and what three AI booking chats did with the same kind of request. One of the three is ours, Typelessity.'],
  // TYL-OVERVIEW-ARTICLE (05.12): the article of the overview video.
  ['what-does-an-ai-booking-widget-do-2026', 'What does an AI booking widget do?', "An AI booking widget takes a booking on your website in the customer's own words. Typelessity step by step: voice, choices, review, delivery, setup, price."],
  // TYL-PAGE-FREE-WIDGET (15.12): the page that answers «Is there a free booking widget for my website?».
  ['free-booking-widget-for-your-website', 'Is there a free booking widget for my website?', 'Yes: the Typelessity Free Pilot is €0, no time limit, up to 50 booking requests a month and up to 20 new conversations in 24 hours, 1 site. Not a calendar.'],
  // TYL-PAGE-HOWTO-AI-BOOKINGS (15.12): the page that answers «How can I use AI to take appointment bookings?».
  ['how-to-take-appointment-bookings-with-ai', 'How can I use AI to take appointment bookings?', 'A chat on your website takes a booking from what the customer says and sends you the request. Typelessity does it in six steps; it is not a calendar.'],
  // TYL-AI-RECEPTIONIST (15.12): the buyer guide «AI receptionist or AI booking assistant?»; its K9 words are handled in e2e/claims-dictionary.ts and e2e/comparison-pairs.ts (SUMMARY_PAGE_WORDS).
  ['ai-receptionist-or-ai-booking-assistant', 'AI receptionist or AI booking assistant?', 'An AI receptionist takes your phone calls; an AI booking assistant takes bookings in a chat on your website. Which one you need, and what to ask.'],
];
const BLOG_PAGES: ReadonlyArray<readonly [slug: string, title: string, description: string]> = [...BASE_PAGES, ...EN_PAIRS.map((p) => [p.slug, p.title!, p.description!] as const)];
const SUFFIX = ' — Typelessity';
/** The <title> of the page: the article component adds « — Typelessity» only when the title does not name the brand itself (the rule of blog-post.component.ts: `titleHasBrand`). */
const tagOf = (title: string): string => (title.includes('Typelessity') ? title : `${title}${SUFFIX}`);
const BLOG_LIST = { title: 'Blog: AI booking guides and comparisons', description: 'Articles on booking by chat: how the engine works, how the pilot is priced, and how booking tools differ.', h1: 'AI booking guides and comparisons' };
const SLUGS = BLOG_PAGES.map((p) => p[0]);
const WIDGETS = 'best-ai-booking-widgets-2026';
const SALON = 'best-ai-booking-beauty-salons-2026';
const TRANSFER = 'best-ai-booking-transfer-services-2026';

const HTML = new Map<string, string>();
const read = (rel: string): string => {
  const p = join(BROWSER, rel);
  if (!existsSync(p)) throw new Error(`${p} missing — run \`npm run build\` before this check.`);
  return readFileSync(p, 'utf8');
};
const page = (slug: string) => HTML.get(`blog/${slug}/index.html`)!;
const meta = (html: string, attr: 'name' | 'property', key: string) =>
  decode(html.match(new RegExp(`<meta[^>]*${attr}="${key}"[^>]*content="([^"]*)"`))?.[1] ?? html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*${attr}="${key}"`))?.[1] ?? '');
const titleTag = (html: string) => decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
const h1 = (html: string) => text(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '');
/** the article body: from class="blog-post__body" to the footer of the post */
const body = (slug: string) => page(slug).match(/class="blog-post__body"[\s\S]*?<\/markdown>/)?.[0] ?? '';
/** the body without links, code and pre: what a reader sees as plain words */
const plain = (slug: string) => body(slug).replace(/<a\b[\s\S]*?<\/a>/g, ' ').replace(/<code\b[\s\S]*?<\/code>/g, ' ').replace(/<pre\b[\s\S]*?<\/pre>/g, ' ');

before(() => {
  for (const s of SLUGS) HTML.set(`blog/${s}/index.html`, read(`blog/${s}/index.html`));
  HTML.set('blog/index.html', read('blog/index.html'));
});

test('the written list and the blog agree: the ten articles of L9, the two articles of the videos and one more for each English pair, one entry for each', () => {
  const files = readdirSync(BLOG_DIR).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/\.mdx$/, '')).sort();
  assert.deepEqual([...SLUGS].sort(), files);
  assert.equal(BASE_PAGES.length, BASE_EN_ARTICLES);
  assert.equal(SLUGS.length, EN_ARTICLE_COUNT);
});

test('L9(а) title, description, h1 and lede of each article follow the pair written here, within 60 and 155 characters', () => {
  const bad: string[] = [];
  for (const [slug, title, description] of BLOG_PAGES) {
    const html = page(slug);
    const tag = titleTag(html);
    if (tag !== tagOf(title)) bad.push(`${slug}: <title> «${tag}»`);
    if (tag.length > 60) bad.push(`${slug}: title is ${tag.length} characters`);
    if (meta(html, 'name', 'description') !== description) bad.push(`${slug}: meta description «${meta(html, 'name', 'description')}»`);
    if (description.length > 155) bad.push(`${slug}: description is ${description.length} characters`);
    if (meta(html, 'property', 'og:title') !== title && meta(html, 'property', 'og:title') !== `${title}${SUFFIX}`) bad.push(`${slug}: og:title «${meta(html, 'property', 'og:title')}»`);
    if (h1(html) !== title) bad.push(`${slug}: h1 «${h1(html)}»`);
    const lede = text(html.match(/class="blog-post__lede"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
    if (lede !== description) bad.push(`${slug}: lede «${lede}»`);
  }
  assert.deepEqual(bad, []);
});

test('L9(а) /blog: title, description, h1 and subtitle follow the strings written here', () => {
  const html = HTML.get('blog/index.html')!;
  assert.equal(titleTag(html), `${BLOG_LIST.title}${SUFFIX}`);
  assert.equal(meta(html, 'name', 'description'), BLOG_LIST.description);
  assert.ok(BLOG_LIST.description.length <= 155);
  assert.equal(h1(html), BLOG_LIST.h1);
  assert.equal(text(html.match(/class="blog-hero__sub"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? ''), BLOG_LIST.description);
  const links = new Set([...html.matchAll(/href="\/blog\/([a-z0-9-]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...links].sort(), [...SLUGS].sort(), '/blog links a different set of articles than the written list (the ten of L9, the article of the video and the English pairs)');
});

test('L9(б) no path is printed as plain words in an article body: every path is a link or code', () => {
  const bad: string[] = [];
  for (const slug of SLUGS) {
    const found = [...plain(slug).matchAll(/(?<![\w/.])\/(blog|pricing|how-it-works|gdpr|install|industries|for-ai-agents|faq|about)\b/g)].map((m) => m[0]);
    if (found.length) bad.push(`${slug}: ${[...new Set(found)].join(' ')}`);
  }
  assert.deepEqual(bad, []);
});

test('L9(в) the articles lead to the pages that own the subject', () => {
  const href = (slug: string, to: string) => body(slug).includes(`href="${to}"`);
  const bad: string[] = [];
  for (const slug of ['latency-budgets', 'whisper-vs-webspeech', 'single-gpt-call', '25-languages-one-prompt', 'cascade-corrections']) if (!href(slug, '/how-it-works')) bad.push(`${slug}: no link to /how-it-works`);
  if (!href(SALON, '/install')) bad.push(`${SALON}: no link to /install`);
  if (!href(SALON, `/blog/${WIDGETS}`)) bad.push(`${SALON}: no link to the comparison`);
  if (!href(TRANSFER, `/blog/${WIDGETS}`)) bad.push(`${TRANSFER}: no link to the comparison`);
  if (!href('single-gpt-call', `/blog/${WIDGETS}`)) bad.push('single-gpt-call: the pointer to other tools does not lead to the comparison');
  assert.deepEqual(bad, []);
});

// the vendors that only the comparison may name: the nine tools of A11 and the five of the older comparison (its history still names them);
// Voiceflow is on the list although no article names it now. The other nine articles of L9 name none of them in plain words today; a pair article names the vendor of that pair (next test).
const VENDORS = /calendly|simplybook|botpress|noform|voiceflow|famulor|sitespeak|\banny\b|jotform|housecall|meetergo|acuity|velaro/i;
const PAIR_SLUGS = EN_PAIRS.map((p) => p.slug);
test('L9(г) vendor facts live in the comparison only; there they are the figures printed from each vendor\'s page, dated (A11)', () => {
  const outside = SLUGS.filter((s) => s !== WIDGETS && !PAIR_SLUGS.includes(s)).filter((s) => VENDORS.test(plain(s))).map((s) => `${s}: ${[...new Set(plain(s).match(new RegExp(VENDORS, 'gi')))].join(' ')}`);
  assert.deepEqual(outside, [], 'a vendor named outside the comparison article and the pair articles (outside a link)');
  const t = text(body(WIDGETS));
  for (const must of [
    'Starter $16 billed annually, $20 monthly', // Acuity Scheduling
    'Basic $45 a month billed annually, $55 shown struck through beside it; AI plans from €39 with 1,000 credits', // anny
    '"Plus €27 /mo billed yearly"; "Then €0.15 per minute"', // Famulor
    'Basic $59 billed annually, $79 monthly', // Housecall Pro
    'Suite €99 for 3 people from year two', // meetergo
    'Starter $29 billed monthly, $24 a month billed yearly, 1,000 credits', // SiteSpeakAI (A11 resync 26.11: «$24 yearly» became «$24 a month billed yearly»)
    'the pricing page address (v20.velaro.com/pricing) returned 404, and the home page prints no plan price', // Velaro
    'Four published tiers, each starting with the free pilot: Free Pilot €0, Starter €149/mo, Pro €369/mo and Enterprise €1,099/mo (Typelessity, as of 2026-12-05)',
    'Acuity Scheduling (2026-12-05)', 'Famulor (2026-12-05)', 'SiteSpeakAI (2026-12-05)',
    'None of the seven vendors whose pages we used prints a price per booking request',
    // the credits table (A11 resync): our stated assumption, and the cheapest plan of each of the three vendors that count chat in credits, with the credits and the count that follow from them
    'a booking takes 8 replies from the assistant',
    'Plus €27 a month, billed yearly 3,000 34 (22–68)', 'Starter $29 billed monthly, $24 a month billed yearly 1,000 125 (83–250)', 'Sidekick €39 a month 1,000 125 (83–250)',
    // A11 resync 2 (26.11, the second frozen text): SiteSpeakAI's «Yes» in the first table is «on a plan with actions», with the plan that has none
    'Yes, on a plan with actions.', 'the Free plan has 0 actions per agent',
    // TY-A11-FAMULOR-MONTHLY (08.12): the Famulor cell quotes the monthly prices read behind the Monthly toggle; «monthly prices were not visible» is in the list of the gone below
    'Monthly toggle (read 2026-12-08): "Plus €35/mo", "Pro €129/mo", "Agency €259/mo"',
  ]) {
    assert.ok(t.includes(must), `the comparison lost «${must}»`);
  }
  // the figures and phrases of the five-tool text (checked 2026-10-15) are gone with it: the first five are new in this list, the rest the older guard already held out
  for (const gone of ['$150/mo', '$10 /seat/mo', '$29 / for the first month then $99 / month', '€11.9 per month, billed annually', 'checked 2026-10-15', 'low double digits', 'Free open-source tier', 'mid double digits', 'scaling with leads captured', 'scaling by features', 'low-to-mid monthly fee', '$12 monthly', '189', 'saved page', 'monthly prices were not visible on the page we read']) {
    assert.ok(!t.includes(gone), `the comparison still says «${gone}»`);
  }
  // (TYL-TBL-1: every table stands in its own wrapper `div.md-table-wrap`, so the legend follows `</table></div>`.)
  // a legend stands right under each of the three vendor tables: the dashes of the two vendors without data are not «no». The fourth table (credits turned into booking requests, A11 resync)
  // has no dashes: the note «How we read the credits.» stands right under it instead.
  assert.equal(body(WIDGETS).match(/<\/table><\/div>\s*<p><em>(?:"|&quot;)—(?:"|&quot;): /g)?.length, 3, 'the legend of the dashes does not stand right under each of the three vendor tables');
  assert.equal(body(WIDGETS).match(/<\/table><\/div>\s*<p><em>How we read the credits\. /g)?.length, 1, 'the note «How we read the credits.» does not stand right under the credits table');
  // the pricing pages of the six vendors that have one (Velaro's returned 404 on 2026-12-05, so its home page stands here), and the pages the credits table rests on (A11 resync): the credits of anny, the calendar-booking page of Famulor, the SiteSpeakAI home page with the FAQ that counts a reply as a credit
  for (const url of ['https://acuityscheduling.com/pricing', 'https://anny.co/en/pricing', 'https://www.famulor.io/pricing', 'https://www.housecallpro.com/pricing/', 'https://meetergo.com/en/pricing', 'https://sitespeak.ai/pricing', 'https://v20.velaro.com/',
    'https://docs.anny.co/en/anny-ai-credits', 'https://docs.famulor.io/assistants/calendar-booking', 'https://sitespeak.ai/']) {
    assert.ok(body(WIDGETS).includes(`href="${url}"`), `the comparison does not link ${url}`);
  }
  // Jotform AI Agents and SimplyBook.me: their terms restrict reading their sites, so no link leads there, and the pricing pages of the old comparison are no longer linked
  assert.doesNotMatch(body(WIDGETS), /href="https?:\/\/[^"]*(?:jotform|simplybook)/i, 'the comparison links the site of a vendor whose pages were not used');
  for (const url of ['https://botpress.com/pricing', 'https://calendly.com/pricing', 'https://noform.ai/pricing/', 'https://simplybook.me/en/pricing', 'https://v20.velaro.com/pricing']) {
    assert.ok(!body(WIDGETS).includes(`href="${url}"`), `the comparison still links ${url}`);
  }
});

// TYL pairs: the class «a pair names its own vendor and Typelessity, and no other vendor of the list». What a pair article may carry besides its own vendor is data of its entry in
// e2e/comparison-pairs.ts (the exact quoted list of the vendor's own integrations), cut out before the names are looked for; the same names elsewhere stay red. The mutants of the checker
// are in src/app/lib/comparison-pairs.spec.ts (`npm test`).
test('L9(г) a pair article names its own vendor and no other vendor of the list, outside the exact quotes its entry carries', () => {
  for (const p of EN_PAIRS) {
    assert.match(p.vendor, VENDORS, `${p.vendor} (the vendor of ${p.slug}) is missing in VENDORS of this spec`);
    assert.ok(VENDORS.test(plain(p.slug)), `${p.slug} does not name its own vendor ${p.vendor} in plain words: the control of this class`);
    assert.deepEqual(foreignVendors(plain(p.slug), p, ANY_VENDOR), [], `${p.slug} names another vendor (outside a link and outside the quoted lists of its entry)`);
  }
});

/** the section of a salon/transfer article that speaks of Typelessity today: from its h2 to the next h2 */
const todaySection = (slug: string) => {
  const m = unmarkName(body(slug)).match(/<h2[^>]*>What does Typelessity do for[\s\S]*?(?=<h2|<\/markdown>)/);
  return m ? m[0] : '';
};
test('L9(д) the salon and the transfer article say nothing about Typelessity that its code does not do', () => {
  const bad: string[] = [];
  for (const slug of [SALON, TRANSFER]) {
    const sec = todaySection(slug);
    if (!sec) { bad.push(`${slug}: the section «What does Typelessity do for…» is not found`); continue; }
    const t = text(sec);
    for (const re of [/geocod/i, /time ?zone/i, /customer['’]?s history/i, /booking history/i]) if (re.test(t)) bad.push(`${slug}: ${re} in the Typelessity section`);
    if (/5\+ languages/.test(text(body(slug)))) bad.push(`${slug}: «5+ languages»`);
    const ths = (body(slug).match(/<th\b/g) ?? []).length;
    if (ths !== 3) bad.push(`${slug}: the table has ${ths} columns, 3 expected`);
    if (!/<td>[^<]*(your (booking|dispatch) system's API|Not built in)/.test(sec)) bad.push(`${slug}: no cell says «through your system's API» or «not built in»`);
  }
  assert.deepEqual(bad, []);
});

test('L9(е) the transfer article ends with the line about the demo, just above the signature', () => {
  const paragraphs = [...body(TRANSFER).matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => text(m[1]));
  const sign = paragraphs.findIndex((p) => p.startsWith('— Alex Isa'));
  assert.ok(sign > 0, 'no signature paragraph');
  assert.equal(paragraphs[sign - 1], 'There is no public demo of a transfer setup yet; the TransEdge demo shows freight pickups.');
});

test('L9(ж) no promise of citation, no percentage and no engine behaviour that we have not measured', () => {
  const BANNED: readonly RegExp[] = [PERCENT_FIGURE, /Princeton/i, /preferentially/i, /citation probability/i, /ends up in a model/i, /highest-leverage/i, /is becoming/i, /most-cited/i, /prefer voice/i, /conversion lift/i, /conversion ceiling/i, /GDPR[- ]compliant/i];
  const bad: string[] = [];
  for (const slug of SLUGS) for (const re of BANNED) {
    const t = text(body(slug));
    // the vendor's own quoted figures of THIS pair (e2e/comparison-pairs.ts quotedPercents) are not our percentage; only this rule is read through the cut, every other word is read in full
    if (re.test(re === PERCENT_FIGURE ? withoutVendorPercents(t, slug) : t)) bad.push(`${slug}: ${re}`);
  }
  assert.deepEqual(bad, []);
});

test('L9(з) updatedAt is the day of the last change of the article, and not before its last commit', () => {
  const bad: string[] = [];
  for (const slug of SLUGS) {
    const { data } = matter(readFileSync(join(BLOG_DIR, `${slug}.mdx`), 'utf8'));
    const updated = String(data['updatedAt']);
    let committed = '';
    try { committed = execFileSync('/usr/bin/git', ['log', '-1', '--date=format-local:%F', '--format=%cd', '--', join('src', 'assets', 'content', 'blog', `${slug}.mdx`)], { cwd: ROOT, env: { ...process.env, TZ: 'Europe/Warsaw' } }).toString().trim(); } catch { /* no git: the other classes still hold */ }
    if (committed && updated < committed) bad.push(`${slug}: updatedAt ${updated} is before its last commit ${committed}`);
    if (!page(slug).includes(`datetime="${updated}"`)) bad.push(`${slug}: the page does not carry updatedAt ${updated}`);
  }
  assert.deepEqual(bad, []);
});

test('TYL-TBL-1 every table of an article stands in its own wrapper div.md-table-wrap in the bytes of the page, English and Polish', () => {
  const bodyOf = (html: string) => html.match(/class="blog-post__body"[\s\S]*?<\/markdown>/)?.[0] ?? '';
  const polish = readdirSync(join(BLOG_DIR, 'pl')).filter((f) => f.endsWith('.mdx')).map((f) => f.replace(/\.mdx$/, '')).sort();
  const pages: [string, string][] = [
    ...SLUGS.map((s) => [`blog/${s}`, body(s)] as [string, string]),
    ...polish.map((s) => [`pl/blog/${s}`, bodyOf(read(`pl/blog/${s}/index.html`))] as [string, string]),
  ];
  const bad: string[] = [];
  let tables = 0;
  for (const [where, html] of pages) {
    const n = (html.match(/<table[\s>]/g) ?? []).length;
    const wrapped = (html.match(/<div class="md-table-wrap"><table[\s>][\s\S]*?<\/table><\/div>/g) ?? []).length;
    tables += n;
    if (wrapped !== n) bad.push(`${where}: ${n} tables, ${wrapped} of them in a wrapper`);
  }
  assert.ok(tables > 30, `a check that finds no tables proves nothing (found ${tables})`);
  assert.deepEqual(bad, []);
});

// TYL-RED-FIX 2.1 (CRO A1, 06.12): a link inside an article body into the portal login carries the attribution of the blog's own sign-up links. The helper cannot be called from an .mdx,
// so the link is a literal, and this guard reads the values from the code that builds the links of the blog (`blogSignupUrl`, src/app/pages/blog/blog-data.ts): the source and the medium are theirs,
// `utm_content` is the construction of the link and must differ from the one of the block at the end of the article (`free-pilot`), so that the two clicks tell themselves apart in the portal's report.
const PORTAL_LINK = /https?:\/\/webappski\.com\/[a-z]{2}\/portal\/login[^\s)"'<>]*/g;
function portalLinkProblems(source: string, lang: 'en' | 'pl' = 'en'): string[] {
  const expected = new URL(blogSignupUrl(lang, 'blog', 'free-pilot'));
  const endBlock = expected.searchParams.get('utm_content');
  const bad: string[] = [];
  for (const raw of source.match(PORTAL_LINK) ?? []) {
    const q = new URL(raw.replace(/&amp;/g, '&')).searchParams;
    for (const key of ['utm_source', 'utm_medium', 'utm_content']) if (!q.get(key)) bad.push(`${raw}: no ${key}`);
    for (const key of ['start', 'utm_source', 'utm_medium', 'utm_campaign']) if (q.get(key) !== expected.searchParams.get(key)) bad.push(`${raw}: ${key} is «${q.get(key)}», the sign-up links of the blog say «${expected.searchParams.get(key)}»`);
    if (q.get('utm_content') === endBlock) bad.push(`${raw}: utm_content is the one of the block at the end of the article («${endBlock}»)`);
  }
  return bad;
}
function mdxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mdxFiles(join(dir, e.name)) : e.name.endsWith('.mdx') ? [join(dir, e.name)] : []));
}

test('L9(и) the checker of the portal links catches a bare link, a missing key, a foreign source or medium and the content of the end block, and lets the right link through', () => {
  const ok = 'https://webappski.com/en/portal/login?start=typelessity&utm_source=typelessity.com&utm_medium=blog&utm_content=free-pilot-inline';
  assert.deepEqual(portalLinkProblems(`[free account](${ok}).`), []);
  for (const mutant of [
    'https://webappski.com/en/portal/login?start=typelessity',
    'https://webappski.com/en/portal/login?start=typelessity&utm_source=typelessity.com&utm_medium=blog',
    'https://webappski.com/en/portal/login?start=typelessity&utm_medium=blog&utm_content=free-pilot-inline',
    'https://webappski.com/en/portal/login?start=typelessity&utm_source=typelessity.com&utm_content=free-pilot-inline',
    'https://webappski.com/en/portal/login?start=typelessity&utm_source=newsletter&utm_medium=blog&utm_content=free-pilot-inline',
    'https://webappski.com/en/portal/login?start=typelessity&utm_source=typelessity.com&utm_medium=email&utm_content=free-pilot-inline',
    'https://webappski.com/en/portal/login?start=typelessity&utm_source=typelessity.com&utm_medium=blog&utm_content=free-pilot',
    'https://webappski.com/en/portal/login?utm_source=typelessity.com&utm_medium=blog&utm_content=free-pilot-inline',
  ]) assert.ok(portalLinkProblems(`[free account](${mutant}).`).length > 0, `the guard does not catch ${mutant}`);
  // a Polish article has the Polish path of the blog: utm_campaign=pl, as the block at its end
  assert.ok(portalLinkProblems(`[konto](${ok})`, 'pl').length > 0, 'a Polish article with a link without utm_campaign=pl');
  assert.deepEqual(portalLinkProblems(`[konto](${ok}&utm_campaign=pl)`, 'pl'), []);
});

test('L9(и) every link into the portal login in an article (.mdx, English and Polish) carries utm_source, utm_medium and utm_content, as the sign-up links of the blog do', () => {
  const files = mdxFiles(BLOG_DIR);
  const bad: string[] = [];
  let links = 0;
  for (const f of files) {
    const source = readFileSync(f, 'utf8');
    links += (source.match(PORTAL_LINK) ?? []).length;
    for (const problem of portalLinkProblems(source, f.includes(`${join('blog', 'pl')}/`) ? 'pl' : 'en')) bad.push(`${f.slice(BLOG_DIR.length + 1)}: ${problem}`);
  }
  assert.ok(files.length >= EN_ARTICLE_COUNT && links >= 1, `a check that finds no link proves nothing (${files.length} files, ${links} links)`);
  assert.deepEqual(bad, []);
});
