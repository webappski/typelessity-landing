import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTROLLER_SENTENCE, PRIVACY, PRIVACY_LAST_UPDATED } from './privacy.content';
import { HOME_VIDEO } from '../home/home-video';

// L13 (legal L-2, G-3): the notice for a visitor of the site names the controller, and the question form on /pricing names it too. One person, one
// string: when the requisites change (gate G-8) they change in both places, and this reads the two sources side by side, so a change in one is red.
const flat = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/&#64;/g, '@').replace(/\s+/g, ' ').trim();

test('the controller on /privacy is the controller of the form notice on /pricing, word for word', () => {
  const form = flat(readFileSync('src/app/shared/contact-form/contact-form.component.ts', 'utf8'));
  assert.ok(form.includes(`${CONTROLLER_SENTENCE}.`), 'the form notice does not carry the controller sentence of /privacy');
});

// TYL fix-pass (ad-law AL-1, decision 26 of 09.11): the controller is named by the NIP. The seller has no EU VAT registration (VIES: INVALID), so a VAT number with the prefix PL is
// a claim about her legal position that is not true. The two sentences are compared above; this one says what they say, so «return VAT ID» in both at once is red too.
test('the controller is named by the NIP and by no VAT number, on /privacy and in the form notice', () => {
  const form = flat(readFileSync('src/app/shared/contact-form/contact-form.component.ts', 'utf8'));
  assert.match(CONTROLLER_SENTENCE, /, NIP: 5862379862$/);
  assert.doesNotMatch(CONTROLLER_SENTENCE, /VAT/i);
  assert.doesNotMatch(form, /VAT ID|PL5862379862/, 'the form notice names a VAT number');
  assert.doesNotMatch(flat(PRIVACY.body), /VAT ID|PL5862379862/, 'the privacy page names a VAT number');
  // self-check: the pattern catches the old sentence
  assert.match('Poland, VAT ID: PL5862379862', /VAT ID|PL5862379862/);
});

test('the notice says what Art. 13 asks of a site that sets no analytics: who, what, basis, recipient, transfer, storage, rights, complaint', () => {
  const body = flat(PRIVACY.body);
  for (const part of ['Who runs this website', 'info@webappski.com', 'IP address', 'Art. 6(1)(f)', 'Vercel Inc.', 'Standard Contractual Clauses', 'Data Privacy Framework', 'ty-theme', 'access, correction, erasure, restriction, portability', 'UODO']) {
    assert.ok(body.includes(part), `the notice lost «${part}»`);
  }
});

test('the notice claims nothing it cannot back: no analytics, no seal, no residency, no log period it does not know', () => {
  const body = flat(PRIVACY.body);
  assert.doesNotMatch(body, /GDPR[- ](compliant|aligned)|hosted in the EU|runs in the EU|\b\d+ days\b|cookie banner/i);
  assert.ok(PRIVACY.seoTitle.length <= 60 && PRIVACY.description.length >= 70 && PRIVACY.description.length <= 160, 'title or description out of range');
});

// The round of judges (legal verdict F-1…F-6, 21.10): the sentences that were wrong are gone, the ones that replace them are there. A guard that only asks
// for the new sentence would stay green if the old, false one came back next to it.
test('the legal round: the host and the fonts, the log period, the right to object, Art. 13(2)(f), the pointer to /gdpr — and none of the sentences that were wrong', () => {
  const body = flat(PRIVACY.body);
  for (const part of [
    'sends no request to Google Fonts', // F-1
    'does not let its pages or the demo fetch fonts or stylesheets from Google', // ad-law P2 (03.12): the policy of this site does not apply to the frame of the player
    'so typelessity.com itself sends no request to Google Fonts', 'The YouTube player, once you press play, is YouTube\'s own page in a frame', 'it may load its typeface from Google',
    'kept for no longer than one day', // F-2 (the longest plan of the two the docs name: Hobby 1 hour, Pro 1 day)
    'only as long as it needs them for those purposes',
    'Your right to object', 'on grounds relating to your particular situation (GDPR Art. 21(1))', // F-3
    'loads by itself', 'your own answer to the demo\'s consent question', 'one display setting of the chat window stays in session storage until you close the tab', // F-5
    'No automated decisions are made about you on this website', // F-6
    'is described on [/gdpr](/gdpr)',
  ]) assert.ok(body.includes(part), `the notice lost «${part}»`);
  for (const wrong of ['and its fonts from our widget host', 'for the period its own terms set', 'while it plays']) assert.ok(!body.includes(wrong), `the notice says again what was wrong: «${wrong}»`);
});

test('«Your right to object» is its own paragraph, bold, not a seventh section', () => {
  assert.match(PRIVACY.body, /\n\n\*\*Your right to object\.\*\* /);
  assert.equal((PRIVACY.body.match(/^## /gm) ?? []).length, 6, 'six sections: who, host, browser, form, rights, other notices');
});

// L17 (legal L17-3, 22.10): the Webappski strip of the home page reads the address of the page the visitor came from and the utm_source of the link. The notice says so, and what
// it says is held against the code of the strip: the words «nothing is stored and nothing is sent to us» against the sources (no storage, no request), the marker against the
// addresses of the strip, «the browser sends no referrer» against the `rel` of every link. A sentence the code can contradict is only as good as the test that reads the code.
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const STRIP_DIRS = ['src/app/pages/home/pilot-offer', 'src/app/core/pilot-offer'];
const stripSources = (): Array<[string, string]> => STRIP_DIRS.flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts')).map((f): [string, string] => [`${d}/${f}`, readFileSync(join(ROOT, d, f), 'utf8')]));

test('the notice says that the site reads the utm_source at entry and the home page the referrer, why, that nothing is stored or sent to us, and what the strip link carries', () => {
  const body = flat(PRIVACY.body);
  for (const part of [
    'When you open any page of this site, your browser reads the utm_source of the address once, as the site loads in your tab, and keeps it in memory only while the site stays open there',
    'only the Webappski strip on the home page uses it, together with the address of the page you came from (which only the home page reads), to choose which of two texts the strip shows',
    'Nothing is stored and nothing is sent to us',
    'the link to webappski.com carries four campaign parameters (utm_source=typelessity.com, utm_campaign=free-pilot, utm_medium=banner and utm_content=a, b, a-name or b-name)',
    'which tell webappski.com whether you came from an AI assistant; the browser sends no referrer',
    'webappski.com is run by the same person',
  ]) assert.ok(body.includes(part), `the notice lost: ${part}`);
  // it stands in the section about the browser, after the sentence about the theme and before the demo
  const browser = PRIVACY.body.slice(PRIVACY.body.indexOf('## What stays in your browser'), PRIVACY.body.indexOf('## The question form'));
  assert.ok(browser.indexOf('(`ty-theme`)') < browser.indexOf('When you open any page of this site') && browser.indexOf('When you open any page of this site') < browser.indexOf('Once the page has painted'));
  assert.ok(PRIVACY_LAST_UPDATED >= '2026-10-22', `the notice is dated on or after the day of the paragraph: ${PRIVACY_LAST_UPDATED}`);
});

test('what the notice says about the strip is true of its code: it reads referrer and utm_source, stores nothing, sends nothing, and the links carry the marker it names, with no referrer', () => {
  const files = stripSources();
  assert.ok(files.length >= 4, 'the strip sources were found');
  const all = files.map(([, t]) => t).join('\n');
  assert.match(all, /document\.referrer|doc\.referrer/, 'it reads the referrer');
  assert.match(all, /utm_source/, 'it reads the utm_source');
  for (const [name, text] of files) {
    assert.doesNotMatch(text, /localStorage|sessionStorage|document\.cookie|\bfetch\(|XMLHttpRequest|sendBeacon|HttpClient/, `${name}: the notice says nothing is stored and nothing is sent`);
  }
  // «When you open any page … reads the utm_source once, as the site loads, keeps it in memory»: the application builds the service at its start, on any page, and the service reads the
  // query once, into a field, with no storage («only the home page reads the address of the page you came from»: no other file of the site reads document.referrer)
  assert.match(readFileSync(join(ROOT, 'src/app/app.ts'), 'utf8'), /constructor\(\) \{ inject\(EntryUtmSource\); \}/, 'the application builds the entry service at its start, on any page');
  const entry = readFileSync(join(ROOT, 'src/app/core/pilot-offer/entry-utm-source.ts'), 'utf8');
  assert.match(entry, /readonly value: string \| null = isPlatformBrowser\(inject\(PLATFORM_ID\)\)[\s\S]*?\.get\('utm_source'\)/, 'read once into a field, in the browser only');
  const walk = (dir: string): string[] => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.ts$/.test(e.name) && !e.name.endsWith('.spec.ts') ? [`${dir}/${e.name}`] : []));
  const readers = walk('src/app').filter((f) => /\b(?:document|doc)\.referrer\b/.test(readFileSync(join(ROOT, f), 'utf8')));
  assert.deepEqual(readers.filter((f) => !f.startsWith('src/app/pages/home/pilot-offer/')), [], 'only the strip on the home page reads document.referrer');
  assert.ok(readers.length > 0, 'the strip reads it');
  const queryReaders = walk('src/app').filter((f) => /\.get\('utm_source'\)/.test(readFileSync(join(ROOT, f), 'utf8')));
  assert.deepEqual(queryReaders, ['src/app/core/pilot-offer/entry-utm-source.ts'], 'the utm_source of the address is read in one place');
  // the marker: the values of the notice are the values of the component
  const comp = readFileSync(join(ROOT, 'src/app/pages/home/pilot-offer/free-pilot-offer.component.ts'), 'utf8');
  assert.match(comp, /utm_source=typelessity\.com&utm_campaign=free-pilot&utm_medium=banner/, 'the three fixed parameters of the notice; utm_content is the fourth, below');
  assert.match(comp, /utm_content=\$\{this\.source\(\)\.state\}`/, 'the question carries utm_content=a|b');
  assert.match(comp, /utm_content=\$\{this\.source\(\)\.state\}-name`/, 'the name link carries utm_content=a-name|b-name');
  // the browser sends no referrer: every link of the strip that leaves the site has noreferrer
  const html = readFileSync(join(ROOT, 'src/app/pages/home/pilot-offer/free-pilot-offer.component.html'), 'utf8');
  const links = [...html.matchAll(/<a\b[\s\S]*?>/g)].map((m) => m[0]);
  assert.equal(links.length, 3, 'three links: the name, and the question in its long and in its short form (since 10.12 the strip has no button)');
  for (const l of links) assert.match(l, /rel="noopener noreferrer"/, `a link of the strip without noreferrer: ${l.slice(0, 80)}`);
});

// TYL-VIDEO-COMPARE: the paragraph about the video (owner.md §3), in the wording of the legal review of the batch (ad-law P1 + P3, 03.12: both pages
// that show the player (TYL-OVERVIEW-ARTICLE K2, 06.12: the pages of the two videos: the home page and two articles; the processing is the same), the purpose, who decides what, the settings of the browser, nothing comes back from the player). Written here as the verdict wrote it.
const VIDEO_PARAGRAPH = '**The video on this site.** The home page and the articles [Which booking widget for your website in 2026?](/blog/which-booking-widget-for-your-website-2026) and [What does an AI booking widget do?](/blog/what-does-an-ai-booking-widget-do-2026) show our videos from YouTube. Until you press play, the page shows a picture stored on this site, and your browser sends nothing to YouTube or Google. When you press play, your browser loads YouTube\'s embedded player from www\\.youtube-nocookie.com (YouTube\'s Privacy Enhanced Mode) to play the video, and sends Google your IP address, your browser details and the address of this site (typelessity.com). We decide that the player loads only after a press and that your browser then sends these data to Google; what Google does with them after that, Google decides. This site uses YouTube API Services. YouTube\'s developer policies say that the player shares some basic user data with YouTube when it loads, and Google may store or read information in your browser; you can block or delete what is stored in your browser\'s settings. Google says that in this mode the view is not used to personalize your YouTube experience or the advertising shown to you outside this site, and that any ads served in the player are non-personalized. For users in the European Economic Area or Switzerland, Google names Google Ireland Limited as the controller; Google LLC (United States) states that it is certified under the EU-US Data Privacy Framework, and Google relies on Standard Contractual Clauses where no adequacy decision covers a transfer. What Google collects, why, and how long it keeps it is set out in the [Google Privacy Policy](https://policies.google.com/privacy). We receive nothing from the player. We load the player only when you press play, and we treat that press as your consent (GDPR Art. 6(1)(a)); you can withdraw it by leaving or reloading the page, which does not undo what was already sent.';

test('the notice has the paragraph about the video, word for word, in the section about the browser, after the demo and before the form', () => {
  const browser = PRIVACY.body.slice(PRIVACY.body.indexOf('## What stays in your browser'), PRIVACY.body.indexOf('## The question form'));
  assert.ok(flat(browser).includes(VIDEO_PARAGRAPH), `the notice lost: ${VIDEO_PARAGRAPH.slice(0, 80)}`);
  assert.ok(browser.indexOf('Once the page has painted') < browser.indexOf('**The video on this site.**'), 'it stands after the paragraph about the demo');
  const para = browser.slice(browser.indexOf('**The video on this site.**'));
  // the name of the host holds the letters (youtube-nocookie.com), so it is taken out before the word is looked for
  assert.doesNotMatch(para.replaceAll('youtube-nocookie.com', ''), /cookie/i, 'Google says nothing about cookies in this mode, so the page does not');
  for (const part of ['Art. 6(1)(a)', 'Google Ireland Limited', 'Standard Contractual Clauses', 'policies.google.com/privacy', 'This site uses YouTube API Services']) {
    assert.ok(para.includes(part), `the paragraph lost «${part}»`);
  }
});

test('the sentence about storage and the description do not claim more than is true once the player is pressed', () => {
  const body = flat(PRIVACY.body);
  assert.ok(!body.includes('The site sets no analytics, advertising or tracking storage. If you choose'), 'the old sentence is back');
  assert.ok(body.includes('This site sets no analytics, advertising or tracking storage of its own; the YouTube player, if you press play, is described below.'), 'the new sentence is not there');
  assert.equal(PRIVACY.description, 'What typelessity.com collects about a visitor: what its host receives, what your browser keeps, the demo, the YouTube player. No analytics or ads of our own.');
  assert.ok(PRIVACY_LAST_UPDATED >= '2026-12-03', `the notice is dated on or after the day of the paragraph: ${PRIVACY_LAST_UPDATED}`);
});

// A sentence the code can contradict is only as good as the test that reads the code.
test('what the notice says about the video is true of its code: the host it names, a picture stored on this site, nothing fetched before the press', () => {
  const host = new URL(HOME_VIDEO.embedUrl).host;
  // «www\\.» is the markdown escape that keeps the host name plain text (no http:// autolink, e2e/privacy-notice.spec.ts)
  assert.ok(flat(PRIVACY.body).includes(`from ${host.replace(/^www\./, 'www\\.')} (`), `the notice lost the YouTube host ${host}, written so that it is not made a link`);
  for (const path of Object.values(HOME_VIDEO.poster)) {
    assert.match(path, /^\/video\//);
    assert.ok(readdirSync(join(ROOT, 'public/video')).includes(path.slice('/video/'.length)), `${path} is not a file of this site`);
  }
  const dir = 'src/app/pages/home/video';
  const sources = readdirSync(join(ROOT, dir)).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts'));
  assert.ok(sources.length >= 2, 'the sources of the player were found');
  for (const f of sources) {
    assert.doesNotMatch(readFileSync(join(ROOT, dir, f), 'utf8'), /preconnect|dns-prefetch|iframe_api|ytimg|requestIdleCallback|setTimeout|IntersectionObserver|fetch\(/, `${f}: the notice says nothing is sent before the press`);
  }
});
