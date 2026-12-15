import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ANY_VENDOR } from './comparison-pairs';
import { countClaims } from './claims-dictionary';
import { unmarkName } from './name-mark';
import { EMBED_SNIPPET, WIDGET_SCRIPT_URL } from '../src/app/core/integrations/embed-snippet';
import { EN } from '../src/app/i18n/translations.en';
import { STABLE_KEYS, branchStrings, liveStrings, portalHead, type StableName } from './portal-labels';

// TYL-INSTALL-EMBED-SECTION (Q1215-5, VIS-4, 2026-12-15): the section «How do I embed booking on my website?» of /install, as a reader and a crawler receive it
// (the built bytes: `npm run build` first). Guards G1–G5, G7, G8 of the card (pending-review/2026-12-15/TYL-INSTALL-EMBED-SECTION/card.md §4); G6 (the three steps and
// their readers) is held by the older specs, on the round of the batch. Every guard has a mutant (mutants.sh of the card): one change, this spec red.
//   LANDING_DIST      another copy of dist/typelessity-landing/browser (the mutation run);
//   LANDING_SRC       another copy of tools/build-sitemap.ts's folder root (the mutation run of G7) — default the repo;
//   TY_PORTAL_ROOT / PORTAL_EN_JSON   the portal, as e2e/portal-labels.ts reads it (the words of its screens are READ, not typed here; the section borrows them);
//   TY_PRODUCT_ROOT   the product clone (default ~/Projects/typelessity): where the button stands and what a visitor sees without a published config are read from it.
// What this spec does not hold: how the screens of the live cabinet LOOK behind the sign-in (the words are proved by the public en.json, the order by the code of the portal);
// how the button looks on a real site (a parent with a transform changes `position: fixed`); whether an AI engine cites the page (a paid measurement).

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const REPO = process.env['LANDING_SRC'] ?? ROOT;
const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');
const ARTICLE = '/blog/how-to-take-appointment-bookings-with-ai';
const SECTION_DAY = '2026-12-15';

const decode = (s: string) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (html: string) => decode(unmarkName(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** what stands between quotation marks, straight or curly */
const quotesOf = (s: string) => [...s.matchAll(/["“„]([^"”“]+)["”“]/g)].map((m) => m[1].trim());

let page = '';
let main = '';
/** the section `#embed`, whole */
let section = '';
/** its inner HTML */
let inner = '';
/** its words with the inline code taken out (the code holds quotation marks and tag names of its own) */
let plain = '';

before(() => {
  const p = join(DIST, 'install', 'index.html');
  assert.ok(existsSync(p), `${p} missing — run \`npm run build\` before this check`);
  page = readFileSync(p, 'utf8');
  main = page.slice(page.indexOf('<main'));
  const found = [...main.matchAll(/<section\b[^>]*\bid="embed"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.equal(found.length, 1, `/install has ${found.length} sections with id="embed", not one — the section about embedding is not in the build (run \`npm run build\` after it is written)`);
  section = found[0][0];
  inner = found[0][1];
  plain = text(inner.replace(/<code\b[\s\S]*?<\/code>/g, ' '));
});

test('G1 every quotation of the section is a label of the cabinet, in the words the portal prints, and the five that matter are all there', (t) => {
  t.diagnostic(`portal origin/main ${portalHead()} (${process.env['TY_PORTAL_ROOT'] ?? '~/Projects/webappka'})`);
  const live = liveStrings();
  const branch = branchStrings();
  const labels = new Map<StableName, string>();
  for (const [name, key] of Object.entries(STABLE_KEYS) as [StableName, string][]) {
    const v = live[key];
    assert.ok(typeof v === 'string' && v.length > 0, `the live cabinet has no string ${key} (the portal renamed or dropped it): read the section against the screen again`);
    assert.equal(branch[key], v, `${key}: the live cabinet says «${v}», the working tree of the portal says «${String(branch[key])}» — the next release of the portal changes this screen; read the section again when it is out`);
    labels.set(name, v);
  }
  const known = new Set(labels.values());
  const quoted = quotesOf(text(inner.replace(/<code\b[\s\S]*?<\/code>/g, ' ')));
  for (const q of quoted) assert.ok(known.has(q), `the section quotes «${q}», which is no label of the cabinet (e2e/portal-labels.ts STABLE_KEYS)`);
  for (const name of ['publish', 'embedCode', 'self', 'other', 'check'] as const) {
    assert.ok(quoted.includes(labels.get(name)!), `the section does not quote «${labels.get(name)}» (${name})`);
  }
});

test('G2 the two parts of the code are the lines the portal hands out; «two lines» only beside «config»; one attribute; no other form of the install', () => {
  const lines = EMBED_SNIPPET.split('\n');
  assert.equal(lines.length, 2, 'the embed code of /install is not two lines any more (src/app/core/integrations/embed-snippet.ts)');
  const script = /^<(script)\s+type="([^"]+)"/.exec(lines[0]);
  const element = /^<([a-z-]+)((?:\s+[a-z-]+="[^"]*")+)\s*>/.exec(lines[1]);
  assert.ok(script && element, 'the embed code no longer has the shape this guard reads: a script tag, then the element with attributes');
  const attrs = [...element[2].matchAll(/([a-z-]+)=/g)].map((m) => m[1]);
  assert.deepEqual(attrs, ['api-url'], 'the element of the embed code carries more than api-url: the section says «one attribute»');
  const codes = [...inner.matchAll(/<code\b[^>]*>([\s\S]*?)<\/code>/g)].map((m) => decode(m[1]).trim());
  for (const want of [`${script[1]} type="${script[2]}"`, element[1], attrs[0]]) assert.ok(codes.includes(want), `the section does not name «${want}» in code (the parts of EMBED_SNIPPET)`);
  assert.match(plain, /\bone attribute\b/i, 'the section does not say that the element has one attribute');
  // the host is the product's: the block of /install and the code of the portal agree, so the section does not repeat it (a copy goes stale)
  const embedCode = join(PRODUCT_ROOT, 'packages/api/src/lib/embed-code.ts');
  assert.ok(existsSync(embedCode), `no source of the product: ${embedCode}; set TY_PRODUCT_ROOT or clone the repository`);
  const host = /WIDGET_SCRIPT_URL\s*=\s*'([^']+)'/.exec(readFileSync(embedCode, 'utf8'))?.[1];
  assert.ok(host, 'the product no longer has the shape this guard reads: WIDGET_SCRIPT_URL in embed-code.ts');
  assert.equal(WIDGET_SCRIPT_URL, host, 'the host of the widget in /install is not the host of the product');
  assert.doesNotMatch(inner, /https?:\/\/(?!typelessity\.com\b)/, 'the section prints an address (a host goes stale; the block below holds it)');
  // «two lines»: the window of the sentence around it (up to 80 characters, stopping at a full stop or a tag) carries the WORD config — the raw bytes, as K1 reads them
  const windows = [...inner.matchAll(/[^.<>]{0,80}\b(?:two|2)[ -]lines?\b[^.<>]{0,80}/gi)].map((m) => m[0]);
  assert.ok(windows.length >= 1, 'the section does not say «two lines»');
  for (const w of windows) assert.match(w, /\bconfig\b/i, `«two lines» stands without «config» beside it: «${w.trim()}»`);
  assert.match(plain, /once your config is published|after your config is published/i, 'the section does not say that the code works once the config is published');
  assert.doesNotMatch(text(inner), /\bone[- ]line\b|one line of code|\bnpm (i|install)\b|@typelessity\/widget|cdn\.typelessity\.com/i, 'a form of the install that does not exist is printed');
});

test('G3 the order: the config first, then the steps, then this section, then the code; inside it Publish, the embed code, who pastes, the check', () => {
  const at = (needle: string) => main.indexOf(needle);
  assert.ok(at('id="config-first"') >= 0 && at('install-steps') >= 0 && at('id="embed"') >= 0 && at('install-code') >= 0, 'a block of /install is missing');
  assert.ok(at('id="config-first"') < at('install-steps'), '#config-first is not before the three steps');
  assert.ok(at('install-steps') < at('id="embed"'), 'the section about embedding is not after the three steps');
  assert.ok(at('id="embed"') < at('install-code'), 'the section about embedding is not before the code block');
  const live = liveStrings();
  const order = (['publish', 'embedCode', 'self', 'other', 'check'] as const).map((n) => live[STABLE_KEYS[n]]);
  const quoted = quotesOf(text(inner.replace(/<code\b[\s\S]*?<\/code>/g, ' ')));
  const first = order.map((q) => quoted.indexOf(q));
  first.forEach((p, i) => assert.ok(p >= 0, `«${order[i]}» is not quoted`));
  for (let i = 1; i < first.length; i++) assert.ok(first[i] > first[i - 1], `«${order[i]}» comes before «${order[i - 1]}»: the portal goes the other way round (Publish, the embed code, who will paste it, the check)`);
});

test('G4 the question and the answer: «embed» in the visible heading; the first paragraph names the config, the publishing and the two lines; the title and the meta are as they were', () => {
  const h2 = text(inner.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? '');
  assert.match(h2, /\bembed\b/i, `the heading of the section is «${h2}»: «embed» is not in it (a word in an aria-label is no heading)`);
  const first = text(inner.slice(inner.indexOf('</h2>')).match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '');
  assert.match(first, /\bconfig\b/i, `the first paragraph («${first.slice(0, 60)}…») does not name the config`);
  assert.match(first, /\bpublish/i, 'the first paragraph does not name the publishing');
  assert.match(first, /\btwo lines\b/i, 'the first paragraph does not say «two lines»');
  const title = text(page.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
  assert.equal(title, `${EN['seo.install.title']} — Typelessity`, 'the <title> of /install changed: the section does not touch it (install-facts reads its bytes)');
  const description = decode(page.match(/<meta\b[^>]*\bname="description"[^>]*\bcontent="([^"]*)"/)?.[1] ?? '');
  assert.equal(description, EN['seo.install.description'], 'the meta description of /install changed: the section does not touch it (llms.txt carries it word for word)');
});

test('G5 no other service, no figure, no promise of a platform; the links are the article and the demo; no list of steps, no second code block, no way into the portal', () => {
  assert.doesNotMatch(plain, /\d/, 'a figure stands in the plain words of the section (a limit, a price, a count of minutes)');
  assert.doesNotMatch(plain, /\bminutes?\b|\bhours?\b|works? on any (site|website)|any website platform|same working day/i, 'a time or a promise of «any site» stands in the section');
  assert.doesNotMatch(text(inner), ANY_VENDOR, 'a vendor of the list of the landing is named');
  assert.doesNotMatch(text(inner), /WordPress|Wix|Squarespace|Shopify|Webflow|Joomla|Drupal|Calendly|Setmore|Picktime|ChatGPT|Claude|Gemini/i, 'a platform or another service is named (the pages for platforms are a task of their own)');
  const hrefs = [...inner.matchAll(/href="([^"]+)"/g)].map((m) => decode(m[1]));
  assert.deepEqual([...new Set(hrefs)].sort(), [ARTICLE, '/demo'].sort(), 'the links of the section are not exactly the article of the screens and the demo');
  assert.ok(!/webappski\.com/i.test(inner), 'the section links into the portal (a text link into the portal names the account, K3; this section has none)');
  assert.doesNotMatch(inner, /<pre\b/, 'a code block stands inside the section (a second block is a new pattern: a brief from the designer first)');
  assert.doesNotMatch(inner, /<ol\b/, 'a numbered list stands inside the section (the three steps of /install are the only one)');
  assert.deepEqual(countClaims(page, 'install/index.html'), {}, 'a word of the dictionary of claims (K1–K16) is on /install');
});

/** the line of tools/build-sitemap.ts that dates /install */
function sitemapLiteral(): string {
  const src = join(REPO, 'tools', 'build-sitemap.ts');
  assert.ok(existsSync(src), `${src} missing`);
  const m = /path:\s*'\/install',\s*lastmod:\s*'(\d{4}-\d{2}-\d{2})'/.exec(readFileSync(src, 'utf8'));
  assert.ok(m, 'tools/build-sitemap.ts has no line `{ path: \'/install\', lastmod: \'…\' }`');
  return m[1];
}

test('G7 the sitemap dates /install by this change: the line of the generator is the built date, not older than the section, and while the page is edited it is today', () => {
  const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const built = new RegExp('<loc>https://typelessity\\.com/install</loc>\\s*<lastmod>([^<]*)</lastmod>').exec(xml)?.[1];
  assert.ok(built, 'sitemap.xml has no /install');
  const literal = sitemapLiteral();
  assert.equal(built, literal, `sitemap.xml dates /install ${built}, the generator says ${literal}: build again`);
  assert.ok(literal >= SECTION_DAY, `/install is dated ${literal}, before the day the section about embedding was added (${SECTION_DAY}): a crawler is told the page has not changed`);
  let dirty = '';
  try {
    dirty = execFileSync('/usr/bin/git', ['-C', REPO, 'status', '--porcelain', '--', 'src/app/pages/install/'], { encoding: 'utf8' }).trim();
  } catch {
    dirty = '';
  }
  const today = new Date().toLocaleDateString('sv-SE'); // the local date, YYYY-MM-DD
  const tomorrowUtc = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  assert.ok(literal <= tomorrowUtc, `/install is dated ${literal}, a day that has not come (tomorrow, UTC, is ${tomorrowUtc})`);
  if (dirty) assert.equal(literal, today, `the files of /install are being edited and the sitemap says ${literal}, not today (${today}): the date of the commit goes in the generator`);
});

function product(rel: string): string {
  const p = join(PRODUCT_ROOT, rel);
  assert.ok(existsSync(p), `no source of the product: ${p}; set TY_PRODUCT_ROOT or clone the repository`);
  return readFileSync(p, 'utf8');
}

test('G8 the words about the button and about the code put in too early are the code of the product, and the advice about the footer is the advice of the portal', () => {
  const widget = product('packages/widget/src/components/typelessity-widget.ts');
  const styles = product('packages/widget/src/components/widget.styles.ts');
  const shared = product('packages/shared/src/i18n/en.ts');
  const api = product('packages/widget/src/services/api.service.ts');
  // where the button stands: the default of the attribute, and the rule of the button
  assert.match(widget, /attribute:\s*'position'\s*\}\)\s*position:\s*WidgetPosition\s*=\s*'bottom-right'/, 'the product no longer puts the button bottom-right by default (typelessity-widget.ts `position`): fix the section');
  assert.match(styles, /\.widget-trigger\s*\{\s*position:\s*fixed;\s*bottom:\s*\d+px;\s*right:\s*\d+px;/, 'the product no longer fixes the button to the bottom-right corner of the window (widget.styles.ts `.widget-trigger`): fix the section');
  assert.match(plain, /\bbottom-right corner\b/i, 'the section does not say that the button is in the bottom-right corner');
  assert.match(plain, /\b(?:does not|do not|doesn’t|don’t) move/i, 'the section does not say that the place of the code does not move the button');
  // the code before the config is published: the config is read by the address of the page, the answer 404 is a load failure, the window opens by itself with the unavailable text and Retry
  assert.match(api, /async getConfigByDomain\([\s\S]{0,400}?if \(!response\.ok\)[\s\S]{0,120}?throw configLoadFailure/, 'the product no longer fails the load when the config of the address is missing (api.service.ts getConfigByDomain)');
  assert.match(widget, /#hasAutoOpenedOnConfigError[\s\S]{0,260}?#configTask\.error[\s\S]{0,120}?_uiState\s*=\s*'open'/, 'the product no longer opens the window by itself when the config did not load (typelessity-widget.ts)');
  const unavailable = /'widget\.errors\.configUnavailable':\s*'([^']+)'/.exec(shared)?.[1] ?? '';
  const retry = /'widget\.errors\.retryButton':\s*'([^']+)'/.exec(shared)?.[1] ?? '';
  assert.match(unavailable, /temporarily unavailable/i, 'the text the visitor reads no longer says «temporarily unavailable» (shared/src/i18n/en.ts): fix the section');
  assert.equal(retry, 'Retry', 'the button of the error window is no longer «Retry» (shared/src/i18n/en.ts): fix the section');
  assert.match(plain, /temporarily unavailable/i, 'the section does not say what a visitor reads when the code stands before the config is published');
  assert.match(plain, /\bRetry\b/, 'the section does not name the Retry button of that window');
  // the advice: the part every page shares, usually the footer, once — the words of the portal at the Install step
  const advice = liveStrings()['portal.typelessityOwner.install.whereSelf'] ?? '';
  assert.match(advice, /\bfooter\b/i, 'the portal no longer advises the footer at the Install step: fix the section');
  assert.match(advice, /\bevery page\b/i, 'the portal no longer says «every page» at the Install step: fix the section');
  assert.match(plain, /\bfooter\b/i, 'the section does not say where to paste the code (the footer)');
  assert.match(plain, /\bevery page\b/i, 'the section does not say that the place is the one every page shares');
});
