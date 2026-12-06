import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';
import { INSTALL } from '../src/app/pages/install/install.content';
import { EN } from '../src/app/i18n/translations.en';
import { PL } from '../src/app/i18n/translations.pl';

// TY-INSTALL (founder 26.10: «Ни в коем случае мы не должны показывать, что эти только две строчки. Сначала перед этими двумя
// строчками надо написать, что обязательно надо сделать конфиг для вашего сайта»). The classes of the guard, by the number the
// card TY-INSTALL gives them (not the K-numbers of claims-dictionary.ts, a different list):
//   K1  no sentence, stat or structured-data line says «two lines» / «2 lines» / «two-line» without saying «config»;
//   K2  the config comes before the code: the sentence that opens /install, the block #config-first, and the note
//       INSTALL.code.note above every embed code on /install, /how-it-works and /;
//   K3  every button that leads into the Webappski portal is followed, up to the end of its section (or of the header), by the line
//       EN['nav.getStartedNote'] («Free account in the Webappski portal → set up your site in simple steps → get your code»); a text link into the
//       portal names the account itself. The browser side (visible under the button, 390 and 1440, both themes, the phone menu) is e2e/browser/cta-note.pw.ts;
//   K4  the «Questions before you start?» form on /install is the form of /pricing, not a copy of it;
//   K5  what the note says about the code is read from the code of the product: the embed carries no key of a site,
//       and the API answers 404 when the address of the page has no config (R67 п.3, the seam is read, not typed).
// It reads the bytes a visitor and an AI crawler receive (dist/typelessity-landing/browser: html and txt), not the sources;
// K4 and K5 also read sources. Run `npm run build` first.
// LANDING_DIST / LANDING_SRC point the guard at another copy of the build / of src/ (the mutation runs feed them a copy with the
// old text, or a copy of the form, put back; each must go red).

const DIST = process.env['LANDING_DIST'] ?? join(process.cwd(), 'dist', 'typelessity-landing', 'browser');
const SRC = process.env['LANDING_SRC'] ?? join(process.cwd(), 'src');
const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');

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
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
}

let pages: Map<string, string>;

before(() => {
  assert.ok(existsSync(DIST), `${DIST} missing — run \`npm run build\` before this check`);
  pages = new Map(
    walk(DIST)
      .filter((f) => f.endsWith('.html') || f.endsWith('.txt'))
      .filter((f) => !f.endsWith('3rdpartylicenses.txt'))
      .map((f) => [relative(DIST, f), readFileSync(f, 'utf8')] as const),
  );
  assert.ok(pages.size >= 20 && pages.has('install/index.html') && pages.has('llms.txt'), `expected the prerendered site in ${DIST}, found ${pages.size} text files`);
});

// ── K1 ───────────────────────────────────────────────────────────────────────────────────────────
// A class, not a list: the window of the sentence (up to 80 characters on each side, stopping at a full stop or a tag) around any
// «two lines», «2 lines» or «two-line» must carry the WORD «config» (not «configuration»: the old llms.txt line «…writes the configuration), then two
// lines of HTML» had that word in its window and passed the first form of this guard). The raw bytes are read: title, meta and JSON-LD included.
// The one exception is by slug: designing-for-ai-agents quotes Google's page («Two lines from Google's page …»), a different two lines.
const TWO_LINES = /[^.<>]{0,80}\b(?:two|2)[ -]lines?\b[^.<>]{0,80}/gi;
const K1_EXEMPT_PREFIX = 'blog/designing-for-ai-agents';
// «Two lines» of a vendor's documentation, said by a comparison article about the vendor's chat («Two lines of the same documentation describe where the booking goes»): lines of text, not our embed.
// By the exact words, on the page that says them (not the whole page: a pair that later calls our embed «two lines» stays red), and held against the page: a page that no longer says them is red here.
const K1_OTHER_TWO_LINES: Readonly<Record<string, string>> = {
  'blog/typelessity-vs-velaro/index.html': 'Two lines in the same guide',
};

function twoLinesWithoutConfig(body: string): string[] {
  return [...body.matchAll(TWO_LINES)].map((m) => m[0].trim()).filter((s) => !/\bconfig\b/i.test(s));
}
/** The page with its own «other two lines» words cut out (see K1_OTHER_TWO_LINES); the page that does not carry its words is a failure, not a silent pass. */
function withoutOtherTwoLines(path: string, body: string): string {
  const words = K1_OTHER_TWO_LINES[path];
  if (!words) return body;
  assert.ok(body.includes(words), `${path}: the words «${words}» of K1_OTHER_TWO_LINES are not on the page (a stale entry)`);
  return body.split(words).join(' ');
}

test('[K1] the checker catches «two lines» without the config and lets the config sentence through', () => {
  for (const mutant of [
    'then two lines of HTML — a web component',
    '<b>2 lines</b><span>Of code your web developer pastes on your site</span>',
    '"Two-line HTML embed (web component)"',
    'Set up Typelessity in the Webappski portal, paste two lines of HTML, and receive booking requests',
    'a setup wizard in the Webappski portal (step by step, or your own AI writes the configuration), then two lines of HTML — a web component.',
  ]) assert.ok(twoLinesWithoutConfig(mutant).length > 0, `K1 does not catch «${mutant}»`);
  for (const legal of [
    'First your site’s config in the Webappski portal, then the code from the Install step',
    'your config is published; then paste two lines of HTML',
    '<b>2 ways</b><span>To set up your site’s config: yourself in the Webappski portal, or with us for free</span>',
  ]) assert.deepEqual(twoLinesWithoutConfig(legal), [], `K1 flags the legal form «${legal}»`);
  // a vendor's two lines pass on their own page, by their exact words; the same words on another page, and our embed called «two lines» on the same page, stay red
  const [page, words] = Object.entries(K1_OTHER_TWO_LINES)[0]!;
  assert.deepEqual(twoLinesWithoutConfig(withoutOtherTwoLines(page, `<p>${words} describe where the booking goes.</p>`)), [], 'the vendor\'s two lines on their own page');
  assert.ok(twoLinesWithoutConfig(withoutOtherTwoLines('install/index.html', `<p>${words} describe where the booking goes.</p>`)).length > 0, 'the same words on another page');
  assert.ok(twoLinesWithoutConfig(withoutOtherTwoLines(page, `<p>${words} describe it.</p><p>Typelessity is two lines of HTML.</p>`)).length > 0, 'our embed called «two lines» on the same page');
  assert.throws(() => withoutOtherTwoLines(page, '<p>no such words</p>'), /stale entry/, 'a page without its words is a stale entry');
});

test('[K1] no page, post, llms file or structured data says «two lines» of the embed without the config', () => {
  const offenders: string[] = [];
  for (const [path, body] of pages) {
    if (path.startsWith(K1_EXEMPT_PREFIX)) continue;
    for (const s of twoLinesWithoutConfig(withoutOtherTwoLines(path, body))) offenders.push(`${path}: «${s}»`);
  }
  assert.deepEqual(offenders, [], 'a place sells the install as «two lines» and does not say the site needs its config first');
});

// ── K2 ───────────────────────────────────────────────────────────────────────────────────────────
const main = (html: string) => html.slice(html.indexOf('<main'));
// The embed code is the <pre> that holds the element itself; the CSP block names the widget's host (typelessity-widget.vercel.app) and is not code to paste.
const codeBlocks = (html: string) => [...html.matchAll(/<pre\b[^>]*>[\s\S]*?<\/pre>/gi)].filter((m) => /(?:&lt;|<)typelessity-widget\b/.test(m[0]));

test('[K2] /install opens with the config: the first paragraph after the H1, then #config-first before the steps and before the code', () => {
  const html = pages.get('install/index.html')!;
  const afterH1 = html.slice(html.indexOf('</h1>'));
  const first = afterH1.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '';
  assert.ok(visibleText(first).startsWith('Start with your site’s config'), `the first paragraph after the H1 of /install is «${visibleText(first).slice(0, 90)}»`);
  const m = main(html);
  const at = (needle: string) => m.indexOf(needle);
  assert.ok(at('id="config-first"') >= 0, '/install has no #config-first block');
  assert.ok(at('id="config-first"') < at('install-steps'), '#config-first is not before the three steps');
  assert.ok(at('install-steps') < at('install-code'), 'the steps are not before the code');
});

test('[K2] every embed code on /install, /how-it-works and / has the note «Example … works only after your site’s config is published» before it', () => {
  for (const path of ['install/index.html', 'how-it-works/index.html', 'index.html']) {
    const m = main(pages.get(path)!);
    const blocks = codeBlocks(m);
    assert.ok(blocks.length >= 1, `${path} shows no embed code any more: the guard has nothing to hold`);
    let from = 0;
    for (const [i, b] of blocks.entries()) {
      const between = visibleText(m.slice(from, b.index));
      assert.ok(between.includes(INSTALL.code.note), `${path}: the embed code number ${i + 1} has no note before it (between the previous block and this one)`);
      from = b.index! + b[0].length;
    }
  }
});

// ── K4 ───────────────────────────────────────────────────────────────────────────────────────────
test('[K4] /install has exactly one «Questions before you start?» form and it is the component of /pricing, not a copy', () => {
  for (const path of ['install/index.html', 'pricing/index.html']) {
    const html = pages.get(path)!;
    assert.equal([...html.matchAll(/<form\b[^>]*class="[^"]*\bcf\b/g)].length, 1, `${path} has not exactly one form.cf`);
    assert.equal([...html.matchAll(/id="cf-email"/g)].length, 1, `${path}: the id cf-email is not unique`);
  }
  const install = pages.get('install/index.html')!;
  assert.ok(/id="setup-with-us"/.test(install), '/install has no #setup-with-us section');
  assert.ok(install.indexOf('id="setup-with-us"') < install.indexOf('id="cf-email"'), 'the form of /install is not inside #setup-with-us');
  const owners = walk(SRC)
    .filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts'))
    .filter((f) => readFileSync(f, 'utf8').includes('Privacy notice for this form'))
    .map((f) => relative(SRC, f));
  assert.deepEqual(owners, ['app/shared/contact-form/contact-form.component.ts'], 'the privacy notice of the form is printed outside its one component: a copy of the form');
});

// ── K5 ───────────────────────────────────────────────────────────────────────────────────────────
test('[K5] the note is true: the embed carries only api-url, and the product answers 404 when the address has no config', () => {
  const route = join(PRODUCT_ROOT, 'packages/api/src/app/api/config/by-domain/route.ts');
  assert.ok(existsSync(route), `нет исходника продукта: ${route}; задай TY_PRODUCT_ROOT или клонируй репозиторий`);
  const src = readFileSync(route, 'utf8');
  assert.ok(/findByDomain\(hostname\)/.test(src), 'the product no longer finds the config by the hostname of the page: fix INSTALL.code.note');
  assert.ok(/'No active widget is configured for this domain\.',\s*404/.test(src), 'the product no longer answers 404 «No active widget is configured for this domain.»: fix INSTALL.code.note');
  const attrs = (code: string) => [...(code.match(/<typelessity-widget\b([^>]*)>/)?.[1] ?? '').matchAll(/([a-z-]+)=/g)].map((m) => m[1]);
  for (const path of ['install/index.html', 'how-it-works/index.html', 'index.html']) {
    for (const b of codeBlocks(main(pages.get(path)!))) {
      assert.deepEqual(attrs(visibleText(b[0])), ['api-url'], `${path}: the embed code carries more than api-url (a key of the site would make the note false)`);
    }
  }
});

// ── K3 ───────────────────────────────────────────────────────────────────────────────────────────
// Founder 26.10: «всегда, когда юзер нажимает на get it free, надо объяснять юзеру, что мы сейчас перенаправим его на админку, ему надо создать кабинет,
// если у него еще нету». The portal is webappski.com/en/portal/login (pilotSignupUrl); the line stands in the same section as the button, after it.
const NOTE = EN['nav.getStartedNote'];
// On a Polish page the shell (the header) is English and carries NOTE; the buttons of the Polish text carry the Polish line of the block of the next step (blog.cta.note: «Konto w portalu Webappski ... →
// ... → dostajesz kod osadzenia»). A text link is read by its label alone, as on the English pages (code-review CR-3, 26.11: the paragraph around a link says nothing about where the link leads; no Polish text link into the portal exists now,
// the hub carries the button and its line). On a Polish page the label may name the account in Polish: the word «konto» in its forms, whole (not «kontakt», «kontekst»).
// the no-break spaces of the Polish text (T-11, 06.12) are read as spaces, as the page is read by visibleText()
const PL_NOTE = PL['blog.cta.note']!.replace(/[\u00a0\u202f]/g, ' ');
const PORTAL = /href="https:\/\/webappski\.com\/en\/portal\/login/;
// «konto» in the cases it takes (konto, konta, kontu, kontem, koncie), a whole word: «kontakt» and «kontekst» are other words
const PL_ACCOUNT = /(?<![\p{L}\p{N}])(?:kont(?:o|a|u|em)|koncie)(?![\p{L}\p{N}])/iu;

function portalLinksWithoutTheirLine(html: string, polish = false): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    if (!PORTAL.test(m[0])) continue;
    const after = html.slice(m.index! + m[0].length);
    const label = visibleText(after.slice(0, Math.max(after.indexOf('</a>'), 0))).trim();
    if (/class="[^"]*\b(?:vc-btn|btn)\b/.test(m[0])) {
      const end = after.search(/<\/(?:section|header)>/);
      const line = visibleText(end < 0 ? after : after.slice(0, end));
      if (!line.includes(NOTE) && !(polish && line.includes(PL_NOTE))) out.push(`«${label}» has no line after it`);
    } else if (!/account/i.test(label) && !(polish && PL_ACCOUNT.test(label))) {
      out.push(`the text link «${label}» does not name the account`);
    }
  }
  return out;
}

test('[K3] the checker catches a button into the portal with no line after it and lets the line, and a text link that names the account, through', () => {
  const button = '<a class="vc-btn vc-btn-primary" href="https://webappski.com/en/portal/login?start=typelessity">Get it free</a>';
  for (const mutant of [
    `<section>${button}</section>`,
    `<header>${button}</header><section><p>${NOTE}</p></section>`,
    `<section><a href="https://webappski.com/en/portal/login?start=typelessity">Sign in</a></section>`,
  ]) assert.ok(portalLinksWithoutTheirLine(mutant).length > 0, `K3 does not catch «${mutant}»`);
  for (const legal of [
    `<section>${button}<p class="vc-cta-note">${NOTE}</p></section>`,
    `<header>${button}<span class="vc-sr-only">${NOTE}</span></header>`,
    `<section><a href="https://webappski.com/en/portal/login?start=typelessity">Create a free account in the Webappski portal</a></section>`,
  ]) assert.deepEqual(portalLinksWithoutTheirLine(legal), [], `K3 flags the legal form «${legal}»`);
  // a Polish page: the Polish line after the button and the account in the paragraph of a text link are the same rule; without them, and on an English page, they are red
  const plButton = '<a class="vc-btn vc-btn-primary" href="https://webappski.com/en/portal/login?start=typelessity">Wypróbuj Free Pilot</a>';
  const plLink = '<a href="https://webappski.com/en/portal/login?start=typelessity">Wypróbuj Free Pilot</a>';
  for (const mutant of [`<section>${plButton}</section>`, `<section>${plButton}<p class="vc-cta-note">Zaloguj się</p></section>`]) assert.ok(portalLinksWithoutTheirLine(mutant, true).length > 0, `K3 does not catch the Polish «${mutant}»`);
  assert.ok(portalLinksWithoutTheirLine(`<section>${plButton}<p class="vc-cta-note">${PL_NOTE}</p></section>`, false).length > 0, 'the Polish line does not count on an English page');
  assert.deepEqual(portalLinksWithoutTheirLine(`<section>${plButton}<p class="vc-cta-note">${PL_NOTE}</p></section>`, true), [], 'the Polish line after the button');
  // CR-3 (code-review, 26.11): a text link is read by its label alone, as on the English pages; the paragraph around it says nothing about where the link leads. «kontakt» and «kontekst» are not «konto».
  assert.ok(portalLinksWithoutTheirLine(`<p>${plLink}: zapisz się.</p>`, true).length > 0, 'a Polish text link with no account in its label');
  assert.ok(portalLinksWithoutTheirLine(`<p>${plLink}: konto zakładasz w portalu Webappski.</p>`, true).length > 0, 'a Polish text link whose PARAGRAPH names the account is still a link that does not say where it leads');
  for (const label of ['Kontakt z nami', 'Zobacz kontekst', 'W kontakcie z nami', 'Kontaktuj się']) assert.ok(portalLinksWithoutTheirLine(`<p><a href="https://webappski.com/en/portal/login?start=typelessity">${label}</a></p>`, true).length > 0, `the label «${label}» is no word «konto»`);
  for (const label of ['Załóż konto w portalu Webappski', 'Konto w portalu', 'Utwórz konto', 'Logowanie do konta w portalu', 'Zaloguj się na swoim koncie', 'Create a free account in the Webappski portal'])
    assert.deepEqual(portalLinksWithoutTheirLine(`<p><a href="https://webappski.com/en/portal/login?start=typelessity">${label}</a></p>`, true), [], `a Polish text link whose label names the account: «${label}»`);
  assert.ok(portalLinksWithoutTheirLine('<p><a href="https://webappski.com/en/portal/login?start=typelessity">Załóż konto w portalu</a></p>', false).length > 0, 'the Polish word does not count on an English page');
});

test('[K3] every button into the portal, on every page, has the line after it in its section or its header', () => {
  const offenders: string[] = [];
  let buttons = 0;
  for (const [path, html] of pages) {
    if (!path.endsWith('.html')) continue;
    buttons += [...html.matchAll(/<a\b[^>]*>/gi)].filter((m) => PORTAL.test(m[0])).length;
    for (const o of portalLinksWithoutTheirLine(html, path.startsWith('pl/'))) offenders.push(`${path}: ${o}`);
  }
  assert.ok(buttons >= 30, `expected the buttons of the whole site (header on every page), found ${buttons}`);
  assert.deepEqual(offenders, [], 'a button into the portal does not say where it leads');
});
