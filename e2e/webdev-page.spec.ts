import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { EMBED_SNIPPET } from '../src/app/core/integrations/embed-snippet';
import { GDPR, GDPR_DPA_URL } from '../src/app/pages/gdpr/gdpr.content';
import { HOME, PILOT_REQUESTS } from '../src/app/pages/home/home.content';
import { INSTALL } from '../src/app/pages/install/install.content';
import { PRICING_FAQ } from '../src/app/pages/pricing/pricing.content';
import { WEB_DEVELOPERS_PL } from '../src/app/pages/for-web-developers/for-web-developers.content.pl';
import { plNotationIssues } from '../src/app/lib/pl-notation';
import { countClaims } from './claims-dictionary';
import { ZL_SUM, zlOf } from './zloty-guard';
import { distFilesystem, follow, loadRoutes } from './vercel-effective';

// TY-FSR-WEBDEV-PAGE: /for-web-developers (C1) and its Polish page /pl/dla-tworcow-stron (C2), for people who build websites for businesses that take bookings.
// E1–E10 and Q1 of pending-review/2026-12-05/TY-FSR-WEBDEV-PAGE/test-design.md §3. Facts are the constants of the landing (prices, processors,
// retention, limits, the embed code) and the code of the other side of two seams (the email of the product, the portal's words).
// A missing source FAILS with a text, it never skips. Run `npm run build` first. LANDING_DIST points at another copy of dist.

const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');
const PORTAL_ROOT = process.env['TY_PORTAL_ROOT'] ?? join(homedir(), 'Projects', 'webappka');
const DIST = process.env['LANDING_DIST'] ?? join(process.cwd(), 'dist', 'typelessity-landing', 'browser');
const PAGE_DIR = join(process.cwd(), 'src', 'app', 'pages', 'for-web-developers');
const ADDRESS = 'https://typelessity.com/for-web-developers';
const TERMS_URL = 'https://webappski.com/en/legal/terms-typelessity';
const PL_PAGE = 'pl/dla-tworcow-stron/index.html';
const PL_ADDRESS = 'https://typelessity.com/pl/dla-tworcow-stron';
const MAILTO = 'mailto:info@webappski.com?subject=Typelessity%20for%20a%20client%20site';
const SIGNUP = 'https://webappski.com/en/portal/login?start=typelessity&utm_source=webdev&utm_medium=for-web-developers&utm_content=free-pilot';
const K6 = 'Planned for January 2027 (a plan; dates can move): confirmation emails to your customer, and a WordPress plugin.';
const K8 = 'When the request goes by email, it does not confirm the booking: your client receives a booking request and confirms it with the customer.';

const source = (root: string, rel: string): string => {
  const file = join(root, rel);
  assert.ok(existsSync(file), `нет исходника ${file}; задай TY_PRODUCT_ROOT / TY_PORTAL_ROOT или клонируй репозиторий`);
  return readFileSync(file, 'utf8');
};
function html(rel: string): string {
  const file = join(DIST, rel);
  assert.ok(existsSync(file), `${file} missing — run \`npm run build\` before this check`);
  return readFileSync(file, 'utf8');
}
const decode = (s: string) =>
  s.replace(/&#38;|&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&#8217;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const strip = (s: string) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '');
const plain = (s: string) => decode(strip(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
/** every `<tag …>…</tag>` of the string, inner part only (the tags used here do not nest in themselves) */
const blocks = (s: string, tag: string): string[] => [...s.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))].map((m) => m[1]!);
const hrefs = (s: string) => [...strip(s).matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)].map((m) => decode(m[1]!));
const mainHtml = (rel: string) => blocks(html(rel), 'main')[0] ?? '';
const page = () => html('for-web-developers/index.html');
const main = () => mainHtml('for-web-developers/index.html');
const text = () => plain(main());
const head = (pattern: RegExp) => decode(page().match(pattern)?.[1] ?? '');

test('E1 head: lang en, one h1, title and description in range, canonical, og:url and og:locale its own', () => {
  const doc = page();
  assert.match(doc, /<html\b[^>]*\blang="en"/);
  assert.deepEqual(blocks(main(), 'h1').map(plain), ['Typelessity on the websites you build for clients']);
  const title = head(/<title>([^<]*)<\/title>/);
  assert.ok(title.length > 0 && title.length <= 60, `title ${title.length}: ${title}`);
  const description = head(/<meta name="description" content="([^"]*)"/);
  assert.ok(description.length >= 70 && description.length <= 155, `description ${description.length}: ${description}`);
  assert.equal(head(/<link rel="canonical" href="([^"]*)"/), ADDRESS);
  assert.equal(head(/<meta property="og:url" content="([^"]*)"/), ADDRESS);
  assert.equal(head(/<meta property="og:locale" content="([^"]*)"/), 'en_US');
});

test('E2 facts come from the constants: tiers, processors, retention, limits, embed code, the links to the documents', () => {
  const tiers = blocks(main(), 'article');
  assert.equal(tiers.length, 4);
  HOME.pricing.tiers.forEach((tier, i) => {
    const card = tiers[i]!;
    const words = plain(card);
    assert.ok(words.startsWith(tier.name), `tier ${i}: ${words}`);
    const amount = 'period' in tier ? `${tier.price} ${tier.period}` : tier.price;
    assert.ok(words.includes(amount), `tier ${i} price: ${words}`);
    assert.ok(words.includes(tier.sub), `tier ${i} sub: ${words}`);
    const expected = tier.bullets.filter((b) => !/\bsites?\b/i.test(b));
    assert.deepEqual(blocks(card, 'li').map(plain), expected, `tier ${i} bullets`);
    assert.doesNotMatch(card, /<a\b|<button\b/, `tier ${i} has no button`);
    assert.doesNotMatch(words, /Up to \d+ sites|Unlimited sites/);
  });
  const words = text();
  assert.ok(words.includes(`each starts on the Free Pilot, ${HOME.pricing.tiers[0].price}, up to ${PILOT_REQUESTS} booking requests a month.`));

  const table = blocks(blocks(main(), 'tbody')[0] ?? '', 'tr').map((row) => blocks(row, 'td').map(plain));
  assert.deepEqual(table, GDPR.where.rows.map((row) => [...row]));
  assert.ok(words.includes(GDPR.where.h2) && words.includes(GDPR.where.note));
  assert.ok(words.includes(GDPR.retention.items[1]), 'the retention of a delivered request');

  const lists = [...main().matchAll(/<ul\b[^>]*class="gdpr-list"[^>]*>([\s\S]*?)<\/ul>/g)];
  assert.equal(lists.length, 1, 'one list of limits');
  const faqKey = PRICING_FAQ[3].a.replace(/^No\. /, '');
  const faqSla = PRICING_FAQ[4].a.slice(0, PRICING_FAQ[4].a.indexOf('. ') + 1);
  assert.deepEqual(blocks(lists[0]![1]!, 'li').map(plain), [
    K8, GDPR.limits.items[0], faqKey, GDPR.limits.items[2], faqSla, GDPR.limits.items[1], INSTALL.requirements.items[3], K6,
  ]);

  assert.deepEqual(blocks(main(), 'pre').map((b) => decode(b.replace(/<[^>]+>/g, '')))[1], EMBED_SNIPPET);
  for (const link of [GDPR_DPA_URL, TERMS_URL]) assert.ok(hrefs(main()).includes(link), link);

  // the four sentences of the accepted mock that no constant holds, word for word
  for (const sentence of [
    'Typelessity asks for consent before the chat starts. If the visitor declines, the assistant closes and the rest of the site keeps working.',
    'Typelessity is your client’s processor under the DPA (GDPR Article 28); your client, as the controller, decides the legal basis for the booking process.',
    'Where you configure and administer Typelessity for a client’s website, your client is the controller of the visitor data, and you make sure your client is bound by the DPA (Terms, section 5.3). Both of you answer to us under the Terms for that account’s use.',
    'Each account has its own sign-in to the Webappski portal.',
    'Besides your site’s config in the portal, the code on the page is just these two lines. Delete them, and the chat is gone from the site.',
  ]) assert.ok(words.includes(sentence), sentence);
});

test('E3 no literal price or processor name in the files of the page', () => {
  assert.ok(existsSync(PAGE_DIR), `${PAGE_DIR} missing`);
  const files = readdirSync(PAGE_DIR).filter((f) => /\.(ts|html)$/.test(f));
  assert.ok(files.length >= 2, `files of the page: ${files}`);
  const bad: string[] = [];
  for (const file of files) {
    const src = readFileSync(join(PAGE_DIR, file), 'utf8');
    for (const re of [/€\s?\d/, /\d\s?€/, /1,?099|\b149\b|\b369\b/, /Vercel|Supabase|OpenAI|Resend/]) {
      const hit = src.match(re);
      if (hit) bad.push(`${file}: ${hit[0]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('E4 nothing the founder and the guards forbid', () => {
  const doc = page();
  assert.deepEqual(doc.match(/commission|affiliate|white.?label|reseller|referral|partner programme|agenc|same working day/gi) ?? [], []);
  const words = text();
  assert.equal(words.match(/wordpress/gi)?.length, 1, 'WordPress once');
  assert.ok(words.includes(K6), 'and only inside the planned-for-January sentence');
  assert.deepEqual(countClaims(doc, '/for-web-developers'), {});
  assert.equal(words.match(/two lines/gi)?.length, 1);
  const sentence = words.split(/(?<=[.!?])\s+/).find((s) => /two lines/i.test(s))!;
  assert.match(sentence, /config/i, sentence);
  assert.doesNotMatch(words, /set (it|your site) up for you|in minutes/i);
});

test('E5 links: the sign-up carries utm_source=webdev, the letter to us, the pages of the site answer', () => {
  const links = hrefs(main());
  const signup = links.filter((h) => h.includes('/portal/login'));
  assert.ok(signup.length >= 1);
  assert.deepEqual([...new Set(signup)], [SIGNUP]);
  assert.ok(links.includes(MAILTO), 'write to us');
  const routes = loadRoutes();
  const fs = distFilesystem(DIST);
  for (const path of ['/demo', '/pricing', '/gdpr', '/install', '/for-ai-agents']) {
    assert.ok(links.includes(path), `no link to ${path}`);
    assert.equal(follow(routes, path, fs).answer.served, true, path);
  }
});

test('E6 the way in: the footer of / and /pricing, and a link in the body of /pricing', () => {
  for (const rel of ['index.html', 'pricing/index.html']) {
    assert.ok(hrefs(blocks(html(rel), 'footer')[0] ?? '').includes('/for-web-developers'), `footer of ${rel}`);
  }
  assert.ok(hrefs(mainHtml('pricing/index.html')).includes('/for-web-developers'), 'body of /pricing');
});

test('E7 the neighbours keep their own source: / and /install sign up with utm_source=typelessity.com', () => {
  for (const rel of ['index.html', 'install/index.html']) {
    const signup = hrefs(html(rel)).filter((h) => h.includes('/portal/login'));
    assert.ok(signup.length >= 1, rel);
    for (const h of signup) assert.equal(new URL(h).searchParams.get('utm_source'), 'typelessity.com', `${rel}: ${h}`);
  }
});

test('E8 the example letter is the letter of the product, on the demo salon', () => {
  const forwarder = source(PRODUCT_ROOT, 'packages/api/src/services/email-forwarder.service.ts');
  const demo = JSON.parse(source(PRODUCT_ROOT, 'packages/api/src/scripts/fixtures/demos/glow.json')) as { business: { name: string }; fields: { label: string }[] };
  for (const part of ['const subject = `New booking request from ${brand}`', '`New booking request from ${brand}`,', "'Collected fields:',", '`Lead ID: ${leadId}`', "'Forwarded by Typelessity.'", '`  ${row.name}: ${formatValue(row.value)}`']) {
    assert.ok(forwarder.includes(part), `the product letter changed: ${part}`);
  }
  const letter = decode((blocks(main(), 'pre')[0] ?? '').replace(/<[^>]+>/g, ''));
  const lines = letter.split('\n');
  const subject = `New booking request from ${demo.business.name}`;
  assert.equal(lines[0], `Subject: ${subject}`);
  assert.equal(lines[2], subject);
  assert.equal(lines[4], 'Collected fields:');
  const rows = lines.slice(5, lines.indexOf('', 5));
  const labels = rows.map((r) => r.match(/^ {2}([^:]+): \S/)?.[1] ?? r);
  assert.ok(labels.length >= 4, String(labels));
  let at = 0;
  for (const label of labels) {
    at = demo.fields.findIndex((f, i) => i >= at && f.label === label);
    assert.ok(at >= 0, `«${label}» is not a field of the demo config, in order`);
  }
  assert.match(lines.at(-2) ?? '', /^Lead ID: [0-9a-f-]{36}$/);
  assert.equal(lines.at(-1), 'Forwarded by Typelessity.');
  assert.match(text(), /Example\. /);
});

test('E9 the words of the portal: «Disconnect site» and Terms 5.3', () => {
  const en = JSON.parse(source(PORTAL_ROOT, 'public/assets/i18n/en.json')) as Record<string, unknown>;
  const button = 'portal.typelessityOwner.site.disconnect'.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], en)
    ?? en['portal.typelessityOwner.site.disconnect'];
  assert.equal(button, 'Disconnect site');
  assert.ok(text().includes(`“${button}”`), 'the page names the button');
  const terms = source(PORTAL_ROOT, 'public/assets/legal/terms-typelessity.md');
  assert.match(terms, /^###? 5\.3 Agencies/m);
  assert.ok(terms.includes('that other business is the controller'));
});

test('E10 both llms files name the page; llms.txt carries its description word for word', () => {
  const description = head(/<meta name="description" content="([^"]*)"/);
  assert.ok(description, 'the page has a description');
  const llms = readFileSync(join(process.cwd(), 'public', 'llms.txt'), 'utf8');
  const full = readFileSync(join(process.cwd(), 'public', 'llms-full.txt'), 'utf8');
  assert.ok(llms.split('\n').includes(`- [For web developers](${ADDRESS}) — ${description}`), 'llms.txt line');
  assert.match(full, /https:\/\/typelessity\.com\/for-web-developers([^A-Za-z0-9_/-]|$)/m);
  // the llms files are English: the Polish address is named by an English note, so only the address is held
  for (const file of [llms, full]) assert.match(file, /https:\/\/typelessity\.com\/pl\/dla-tworcow-stron([^A-Za-z0-9_/-]|$)/m);
});

test('Q1 (C2) the Polish page: its own head, the same facts as the English one, sums written the Polish way with «netto», nothing forbidden', () => {
  const doc = html(PL_PAGE);
  const body = mainHtml(PL_PAGE);
  const words = plain(body);
  const meta = (pattern: RegExp, d = doc) => decode(d.match(pattern)?.[1] ?? '');
  const TITLE = /<title>([^<]*)<\/title>/;
  const DESCRIPTION = /<meta name="description" content="([^"]*)"/;
  assert.match(doc, /<html\b[^>]*\blang="pl"/);
  assert.equal(meta(/<link rel="canonical" href="([^"]*)"/), PL_ADDRESS);
  assert.equal(meta(/<meta property="og:url" content="([^"]*)"/), PL_ADDRESS);
  assert.equal(meta(/<meta property="og:locale" content="([^"]*)"/), 'pl_PL');
  const title = meta(TITLE);
  assert.ok(title.length > 0 && title.length <= 60 && title !== head(TITLE), `title ${title.length}: ${title}`);
  const description = meta(DESCRIPTION);
  assert.ok(description.length >= 70 && description.length <= 155 && description !== head(DESCRIPTION), `description ${description.length}: ${description}`);
  assert.equal(blocks(body, 'h1').length, 1);
  assert.notDeepEqual(blocks(body, 'h1').map(plain), blocks(main(), 'h1').map(plain));

  const euro = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const cards = blocks(body, 'article');
  assert.equal(cards.length, 4);
  HOME.pricing.tiers.forEach((tier, i) => {
    const card = plain(cards[i]!);
    const amount = euro.format(Number(tier.price.replace(/\D/g, ''))).replace(/\s+/g, ' ');
    assert.ok(card.startsWith(tier.name), `tier ${i}: ${card}`);
    assert.ok(card.includes('period' in tier ? `${amount} / mies. netto` : amount), `tier ${i} price «${amount}»: ${card}`);
    if (!('period' in tier)) assert.doesNotMatch(card, /\/ mies/);
    const bullets = blocks(cards[i]!, 'li').map(plain);
    assert.equal(bullets.length, tier.bullets.filter((b) => !/\bsites?\b/i.test(b)).length, `tier ${i} bullets: ${bullets}`);
    const requests = tier.bullets[0].match(/\d[\d,]*/)![0].replace(/,/g, '');
    assert.ok(bullets[0]!.replace(/(\d) (?=\d{3}\b)/g, '$1').includes(requests), `tier ${i} limit ${requests}: ${bullets[0]}`);
    assert.doesNotMatch(cards[i]!, /<a\b|<button\b/, `tier ${i} has no button`);
  });
  assert.ok(words.includes(PILOT_REQUESTS));

  const table = blocks(blocks(body, 'tbody')[0] ?? '', 'tr').map((row) => blocks(row, 'td').map(plain));
  assert.deepEqual(table.map((row) => row[1]), GDPR.where.rows.map((row) => row[1]));

  const lists = [...body.matchAll(/<ul\b[^>]*class="gdpr-list"[^>]*>([\s\S]*?)<\/ul>/g)];
  assert.equal(lists.length, 1, 'one list of limits');
  const limits = blocks(lists[0]![1]!, 'li').map(plain);
  assert.equal(limits.length, 7, `seven limits, the January sentence is not on the Polish page: ${limits}`);
  for (const digits of GDPR.limits.items[1].match(/\d+/g) ?? []) assert.ok(limits[5]!.includes(digits), `limit ${digits}: ${limits[5]}`);
  // TYL-GOOGLE-TEXTS (10.12.2026): Google is the provider planned from 28.12.2026. The Polish page names it in three places only: the AI row of the table, limits[5] and the clause
  // of the note under the table about the AI Provider Addendum (the twin of the English sentence held by gdpr-facts).
  const aiRow = table[2]!;
  assert.match(aiRow.join(' '), /Google/, `the AI row of the table does not name Google: ${aiRow}`);
  assert.match(limits[5]!, /Google/, `limits[5] does not name Google: ${limits[5]}`);
  const addendum = plain(WEB_DEVELOPERS_PL.where.note).match(/aneks o[^.;]*Google Cloud Poland/)?.[0] ?? '';
  assert.ok(addendum && words.includes(addendum), `the page lacks the clause of the note about the addendum: «${addendum}»`);
  let elsewhere = words;
  for (const dictated of [...aiRow, limits[5]!, addendum]) elsewhere = elsewhere.split(dictated).join(' ');
  assert.deepEqual(elsewhere.match(/Anthropic|Google|Azure|Twilio|SendGrid|Mailgun|Cloudflare|Firebase/g) ?? [], []);
  for (const digits of GDPR.retention.items[1].match(/\d+/g) ?? []) assert.ok(words.includes(digits), `retention ${digits}`);

  assert.deepEqual(doc.match(/commission|affiliate|white.?label|reseller|referral|partner programme|agenc|same working day|prowizj|partnersk|agencj|wordpress/gi) ?? [], []);
  assert.deepEqual(countClaims(doc, '/pl/dla-tworcow-stron'), {});
  const removal = words.split(/(?<=[.!?])\s+/).find((s) => /dwie lini/i.test(s));
  assert.match(removal ?? '', /konfigurac/i, 'the removal sentence names the config next to the two lines');
  assert.ok(!words.includes('Free account in the Webappski portal'), 'the note under the button is Polish');

  const pres = [...body.matchAll(/<pre\b([^>]*)>([\s\S]*?)<\/pre>/g)];
  assert.equal(pres.length, 2);
  assert.equal(decode(pres[0]![2]!.replace(/<[^>]+>/g, '')), decode((blocks(main(), 'pre')[0] ?? '').replace(/<[^>]+>/g, '')), 'the example letter is the product’s, in English');
  assert.equal(decode(pres[1]![2]!.replace(/<[^>]+>/g, '')), EMBED_SNIPPET);
  assert.match(decode(pres[0]![1]!), /aria-label="Przykładowy e-mail ze zgłoszeniem"/);
  assert.doesNotMatch(pres[0]![1]!, /tabindex/);
  assert.match(decode(pres[1]![1]!), /aria-label="[^"]*w bok[^"]*"/);
  assert.match(pres[1]![1]!, /tabindex="0"/);

  // the Polish reading of the sums: the no-break space must reach the rules as itself
  const prose = body.replace(/<pre\b[\s\S]*?<\/pre>/g, ' ').replace(/&nbsp;|&#160;/g, '\u00a0');
  assert.deepEqual(plNotationIssues(prose), []);

  const links = hrefs(body);
  assert.deepEqual([...new Set(links.filter((h) => h.includes('/portal/login')))], [`${SIGNUP}&utm_campaign=pl`]);
  assert.ok(links.some((h) => h.startsWith('mailto:info@webappski.com?subject=')), 'write to us');
  for (const link of ['/demo', '/pricing', '/gdpr', '/install', '/for-ai-agents', GDPR_DPA_URL, TERMS_URL]) assert.ok(links.includes(link), link);
  const pl = JSON.parse(source(PORTAL_ROOT, 'public/assets/i18n/pl.json'));
  const button = 'portal.typelessityOwner.site.disconnect'.split('.').reduce((o: any, k) => o?.[k], pl) ?? pl['portal.typelessityOwner.site.disconnect'];
  assert.ok(button && words.includes(button), `the page names the button «${button}» of the Polish portal`);
});

// Z1 (TY-FSR-PL-PRICE-ZL, the page for web developers; founder 2026-12-06, «по 4.5 … округли, и вот оно и будет сумма»; «мы не выставляем фактуры в евро для ПОЛЯКОВ … просто напиши для них сумму в польских злотых»):
// under the four cards the Polish page prints the three paid prices in złoty, the line of the hub /pl (the same key, the same calculation in src/app/lib/zloty.ts): the euro price × 4,5, rounded half up, «netto» after
// each, nothing else (no rate, no date, no «ok.», nothing about the invoice). The rate and the rounding (ZL_RATE, zlOf of e2e/zloty-guard.ts, shared with pl-section 1i and pl-articles-zloty) and the sums (ZL_DECIDED below) are the DECISION typed in the specs, not read back from the code: a changed rate or rounding is red, and so is a sum that stays old.
const ZL_DECIDED: ReadonlyArray<readonly [string, number]> = [['Starter', 671], ['Pro', 1661], ['Enterprise', 4946]];

/** What the Polish page must say about the sums; `[]` = it holds. `bodyHtml` is the `<main>` of the page. */
function zlotyLineProblems(bodyHtml: string): string[] {
  const out: string[] = [];
  const lines = [...bodyHtml.matchAll(/<p\b[^>]*\bdata-zloty\b[^>]*>([\s\S]*?)<\/p>/g)];
  if (lines.length !== 1) return [`the page has ${lines.length} lines of the sums in złoty, one is the decision`];
  const line = plain(lines[0]![1]!);
  const found = [...line.matchAll(ZL_SUM)].map((m) => Number(m[1]!.replace(/ /g, '')));
  if (found.join() !== ZL_DECIDED.map(([, sum]) => sum).join()) out.push(`the sums in the line are [${found.join(', ')}], the decided ones are [${ZL_DECIDED.map(([, sum]) => sum).join(', ')}]`);
  for (const [name, sum] of ZL_DECIDED) if (!new RegExp(`(?<![\\w])${name} ${sum} zł netto(?!\\p{L})`, 'u').test(line)) out.push(`«${name} ${sum} zł netto» is not in the line`);
  if ((line.match(/\bnetto\b/g) ?? []).length !== ZL_DECIDED.length) out.push('«netto» stands after each of the three sums, once');
  if (/\bok\.\s*\d/.test(line)) out.push('a sum is written as an estimate («ok. N zł»)');
  if (/\bkurs/i.test(line)) out.push('the line names a rate («kurs»)');
  if (/faktur/i.test(line)) out.push('the line says something about the invoice');
  if (/\d{1,2}[.\/]\d{1,2}[.\/]20\d\d|\b20\d\d-\d\d-\d\d\b/.test(line)) out.push('the line prints a date next to the sums');
  // the line stands right under the four cards: after the last card, before the next heading, and no other paragraph between the cards and it
  const at = lines[0]!.index!;
  const lastCard = bodyHtml.lastIndexOf('</article>', at);
  if (lastCard < 0 || /<(?:p|h2)\b/.test(bodyHtml.slice(lastCard, at))) out.push('the line is not the first thing right under the four cards');
  // nothing else on the page carries a sum in złoty
  const all = [...plain(bodyHtml).matchAll(ZL_SUM)].length;
  if (all !== ZL_DECIDED.length) out.push(`the page has ${all} sums in złoty, the line has ${ZL_DECIDED.length} (no other place)`);
  return out;
}

/** What a source file of the page must not hold: the rate or a sum in złoty written out (the line is calculated in src/app/lib/zloty.ts from the euro price of the card). */
const zlotyLiteralsIn = (src: string): string[] => [...src.matchAll(/\d[\d\u00a0 ]*\s?zł(?!\p{L})|\b4[.,]5\b|PLN_PER_EUR\s*=/gu)].map((m) => m[0]);

const srcFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? srcFiles(join(dir, e.name)) : /\.ts$/.test(e.name) && !/\.(spec|generated)\.ts$|\.generated\.ts$/.test(e.name) ? [join(dir, e.name)] : []));

test('Z1 the Polish page prints the three paid prices in złoty under the cards (the euro price × 4,5, half up, «netto»), the same line as /pl from one function; no English page prints a sum in złoty', () => {
  const tiers = HOME.pricing.tiers;
  const euroOf = (i: number) => Number(tiers[i]!.price.replace(/\D/g, ''));
  assert.deepEqual([1, 2, 3].map((i) => tiers[i]!.name), ZL_DECIDED.map(([name]) => name), 'the names of the three paid tiers');
  assert.deepEqual([1, 2, 3].map((i) => zlOf(euroOf(i))), ZL_DECIDED.map(([, sum]) => sum), 'the decision: 149, 369 and 1099 € × 4,5, each exactly on a half, rounded up');
  const body = mainHtml(PL_PAGE);
  assert.deepEqual(zlotyLineProblems(body), [], 'the line of the sums under the cards');
  // the Polish way: «671 zł» with a no-break space reaches the page as itself
  assert.match(body, /Starter 671(?:&nbsp;|\u00a0)zł netto, Pro 1661(?:&nbsp;|\u00a0)zł netto, Enterprise 4946(?:&nbsp;|\u00a0)zł netto\./);
  // the English page and the pages around it print no sum in złoty
  assert.deepEqual([...plain(main()).matchAll(ZL_SUM)], [], 'the English page for web developers has no sum in złoty');
  assert.doesNotMatch(main(), /zł\b/, 'no «zł» in the English page at all');

  // one function, one rate: the sums are calculated in src/app/lib/zloty.ts and the two Polish pages use it; no source file of the page and no other file holds the rate or a sum
  const root = join(process.cwd(), 'src', 'app');
  const withRate = srcFiles(root).filter((f) => /PLN_PER_EUR\s*=/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(root.length + 1));
  assert.deepEqual(withRate, ['lib/zloty.ts'], 'the rate is written once');
  for (const f of ['pages/blog/pl-hub.component.ts', 'pages/for-web-developers/for-web-developers-page.component.ts']) assert.match(readFileSync(join(root, f), 'utf8'), /from '\.\.\/\.\.\/lib\/zloty'/, `${f} takes the sums from lib/zloty.ts`);
  const literal: string[] = [];
  for (const file of readdirSync(PAGE_DIR).filter((f) => /\.(ts|html)$/.test(f))) {
    const hits = zlotyLiteralsIn(readFileSync(join(PAGE_DIR, file), 'utf8'));
    if (hits.length) literal.push(`${file}: ${hits.join(' | ')}`);
  }
  assert.deepEqual(literal, [], 'no sum in złoty and no rate written out in the files of the page');

  // self-check: the guard is red on every way the line can be wrong, green on the real one (a check of nothing proves nothing)
  const mutants: Array<[string, (h: string) => string]> = [
    ['floor: 670 / 1660 / 4945', (h) => h.replace('Starter 671', 'Starter 670').replace('Pro 1661', 'Pro 1660').replace('Enterprise 4946', 'Enterprise 4945')],
    ['half to even: 670 and 1660', (h) => h.replace('Starter 671', 'Starter 670').replace('Pro 1661', 'Pro 1660')],
    ['the sums of the rate 4,40', (h) => h.replace('Starter 671', 'Starter 656').replace('Pro 1661', 'Pro 1624').replace('Enterprise 4946', 'Enterprise 4836')],
    ['the sums of the euro price of the old Starter (no rate at all: 149, 369, 1099)', (h) => h.replace('Starter 671', 'Starter 149').replace('Pro 1661', 'Pro 369').replace('Enterprise 4946', 'Enterprise 1099')],
    ['no «netto» after the first sum', (h) => h.replace('Starter 671&nbsp;zł netto', 'Starter 671&nbsp;zł')],
    ['«brutto» after the last sum', (h) => h.replace('Enterprise 4946&nbsp;zł netto', 'Enterprise 4946&nbsp;zł brutto')],
    ['«ok.» before the middle sum', (h) => h.replace('Pro 1661', 'Pro ok. 1661')],
    ['a rate is named', (h) => h.replace('W&nbsp;złotych:', 'Po kursie 4,50 zł za euro:')],
    ['a date is printed', (h) => h.replace('W&nbsp;złotych:', 'W złotych (stan na 04.12.2026):')],
    ['the invoice in euro is announced', (h) => h.replace('W&nbsp;złotych:', 'Faktury wystawiamy w euro. W złotych:')],
    ['a fourth sum, after Free Pilot', (h) => h.replace('W&nbsp;złotych:', 'W złotych: Free Pilot 0 zł,')],
    ['the line is gone', (h) => h.replace(/<p\b[^>]*\bdata-zloty\b[^>]*>[\s\S]*?<\/p>/, '')],
    ['the line is moved below the counts, away from the cards', (h) => { const m = /<p\b[^>]*\bdata-zloty\b[^>]*>[\s\S]*?<\/p>/.exec(h)![0]; return h.replace(m, '').replace(/(<p\b[^>]*class="gdpr-note"[^>]*><strong)/, `${m}$1`).replace(/(<\/article><!---->\s*<\/div>)/, '$1<p class="gdpr-note">Najpierw inny akapit.</p>'); }],
    ['two lines of the sums', (h) => { const m = /<p\b[^>]*\bdata-zloty\b[^>]*>[\s\S]*?<\/p>/.exec(h)![0]; return h.replace(m, m + m); }],
  ];
  for (const [name, mutate] of mutants) {
    const mutated = mutate(body);
    assert.notEqual(mutated, body, `the mutant «${name}» changes nothing: its anchor is not on the page`);
    assert.notDeepEqual(zlotyLineProblems(mutated), [], `the mutant «${name}» stays green`);
  }
  // the pattern of a sum and the literal check read the forms of the class and refuse what is no sum
  assert.deepEqual([...'Starter 671 zł netto; Enterprise 4 946 zł netto.'.matchAll(ZL_SUM)].map((m) => m[1]), ['671', '4 946']);
  assert.deepEqual([...'po kursie 4,50 zł za euro; to złożone; 5 złotych; 12.5 zł'.matchAll(ZL_SUM)], [], 'a rate, a longer word and a decimal are no sum');
  for (const mutant of ["price: '671 zł'", 'const PLN_PER_EUR = 4.5;', 'rate: 4,5', "sub: 'od 1\u00a0661\u00a0zł'"]) assert.notDeepEqual(zlotyLiteralsIn(mutant), [], `the literal check does not catch «${mutant}»`);
  assert.deepEqual(zlotyLiteralsIn("import { zlotySlots } from '../../lib/zloty'; // Z1\nprotected readonly zlotyLine = this.t.format(key, zlotySlots(HOME.pricing.tiers));"), [], 'the legal use of the function is no literal');
});
