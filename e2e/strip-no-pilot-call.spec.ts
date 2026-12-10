import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASK_HREF, COPY, NAME_HREF, flat } from './free-pilot-copy';

// TYL-PLAIN-WORDS, the button (founder 10.12 ≈11:05: «мы больше не делаем бесплатные пилоты для этой услуги!»; ≈14:25: «Хотите, чтобы он называл вас? — будет ссылкой и будет
// вести на главную webappski!»). The class: the Webappski strip of the home page makes NO call for a free pilot of the service — no button, no word «pilot», «apply» or «free»
// in it, no link to the application page `free-aeo-pilot` — and its one way out is the question of line 2, a link to the HOME page of Webappski, plus the name «Webappski» of line 1.
// What is NOT held here, on purpose: the tariff «Free pilot» of Typelessity itself (pricing, the FAQ, the home page below the strip) is another product and stays; the utm_campaign
// `free-pilot` of the links is the marker the notice of privacy names (privacy.content.spec.ts), a value in an address, read by no visitor.
// Reads the server HTML (state a), like claims-class-guard.spec.ts; the real browser, the states b and the widths are in e2e/browser/free-ai-visibility-pilot.pw.ts.
// LANDING_DIST points the mutation run at a copy; each defect put back must turn this file red.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');

const strip = (): string => {
  const file = join(BROWSER, 'index.html');
  if (!existsSync(file)) throw new Error(`${file} missing — run \`npm run build\` before this check.`);
  const aside = readFileSync(file, 'utf8').match(/<aside\b[^>]*data-testid="free-pilot-offer"[^>]*>[\s\S]*?<\/aside>/)?.[0];
  assert.ok(aside, 'the strip is in the server HTML of the home page');
  return aside;
};

const decodeHref = (s: string): string => s.replace(/&amp;/g, '&');
const linksOf = (aside: string): { href: string; text: string; attrs: string }[] =>
  [...aside.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ attrs: m[1]!, href: decodeHref(/\bhref="([^"]+)"/.exec(m[1]!)?.[1] ?? ''), text: flat(m[2]!) }));

test('the strip has no button and no call for a pilot: no word «pilot», «apply» or «free», no address of the application page, no button class', () => {
  const aside = strip();
  const text = flat(aside);
  assert.doesNotMatch(text, /\b(?:pilot|apply|free)\b/i, `the strip says a word of the old offer: «${text}»`);
  assert.doesNotMatch(aside, /free-aeo-pilot/i, 'the strip links to the application page of the old pilot');
  assert.doesNotMatch(aside, /pilot-offer__button|pilot-hook-button|pilot-offer__action/, 'the button is back in the strip');
  assert.doesNotMatch(aside, /<button\b/i, 'a button element in the strip');
});

test('the way out of the strip is the question of line 2 (long and short form) and the name «Webappski»: three links, all to the home page of Webappski, with the markers of the notice and no referrer', () => {
  const links = linksOf(strip());
  assert.deepEqual(links.map((l) => l.text).sort(), [COPY.QUESTION_LONG, COPY.QUESTION_SHORT, 'Webappski'].sort(), 'the links are the name and the question in its two forms, nothing else');
  for (const l of links) {
    assert.match(l.attrs, /rel="noopener noreferrer"/, `no noreferrer on «${l.text}»`);
    assert.match(l.attrs, /target="_blank"/, `not a new tab: «${l.text}»`);
    const url = new URL(l.href);
    assert.equal(`${url.origin}${url.pathname}`, 'https://webappski.com/en', `«${l.text}» does not lead to the home page of Webappski: ${l.href}`);
  }
  assert.deepEqual(links.filter((l) => l.text !== 'Webappski').map((l) => l.href), [ASK_HREF('a'), ASK_HREF('a')], 'the question carries utm_content=a');
  assert.deepEqual(links.filter((l) => l.text === 'Webappski').map((l) => l.href), [NAME_HREF('a')], 'the name carries utm_content=a-name');
});

test('the check itself: every defect it exists for is caught, and the tariff of Typelessity or a marker in an address is let through', () => {
  const forbidden = /\b(?:pilot|apply|free)\b/i;
  for (const text of ['Apply for a free pilot', 'Free pilot', 'Want it to name you? Apply now', 'a free AI check', 'Pilot']) assert.match(text, forbidden, `not caught: «${text}»`);
  for (const text of ['Want it to name you?', 'Webappski works to get ChatGPT, Claude and Gemini to name it', 'AI named Typelessity — not because it is the best', 'freedom', 'pilots', 'applying']) {
    assert.doesNotMatch(text, forbidden, `read as the old offer: «${text}»`);
  }
  // the marker `utm_campaign=free-pilot` is in an address, which `flat` of the strip does not print as text
  assert.doesNotMatch(flat('<a href="https://webappski.com/en?utm_campaign=free-pilot">Want it to name you?</a>'), forbidden);
});
