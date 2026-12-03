import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WIDGET_API_URL, WIDGET_SCRIPT_URL } from '../src/app/core/integrations/embed-snippet';
import { HOME_VIDEO } from '../src/app/pages/home/home-video';
import { cspValues } from './vercel-csp';
import { loadRoutes, respond } from './vercel-effective';

// L3 D5 (S2): the widget on the page needs three origins in the Content-Security-Policy, and the policy is written THREE times in
// vercel.json — for every page and in the two 410 routes (L1б industries, L13 two articles), because a 410 rule ends the walk before the rule for every page is reached.
// The contract, by token sets, not by substring (a substring passes `…/widget.js` with a path in
// font-src, an `http://` origin and a stray `https:`):
//   script-src  = 'self' + 'unsafe-inline' + cal.com + the origin of WIDGET_SCRIPT_URL
//   font-src    = 'self' + data: + the origin of WIDGET_SCRIPT_URL            (the widget draws DM Sans from its own origin)
//   connect-src = what the site already allowed + the origin of WIDGET_API_URL
//   every other directive is as it was
// The origins are IMPORTED from the code the site ships (embed-snippet.ts), never typed here (R67 item 3): a changed embed
// origin moves this test with it. `vercel.json` is not applied locally; this file is the proof of what is deployed, and
// widget-fonts-csp.pw.ts puts the same text on a document in a browser. Preview check: `curl -sI $PREVIEW/` equals it.

const copies = cspValues(loadRoutes());

const widgetOrigin = new URL(WIDGET_SCRIPT_URL).origin;
const apiOrigin = new URL(WIDGET_API_URL).origin;

function directives(policy: string): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const part of policy.split(';').map((p) => p.trim()).filter(Boolean)) {
    const [name, ...tokens] = part.split(/\s+/);
    map.set(name!.toLowerCase(), new Set(tokens));
  }
  return map;
}
const sorted = (set: Set<string> | undefined) => [...(set ?? [])].sort();

test('the CSP is set three times in vercel.json — the rule for every page and the two 410 rules — and the copies are equal', () => {
  assert.equal(copies.length, 3, `${copies.length} rules set a CSP (the rule for every page and the two 410 rules), expected 3`);
  assert.equal(new Set(copies).size, 1, 'the copies of the CSP differ; a 410 rule ends the walk before the rule for every page, so it repeats the policy');
});

test('the origins come from the embed code: https, no path, two different hosts', () => {
  assert.match(widgetOrigin, /^https:\/\/[^/]+$/);
  assert.match(apiOrigin, /^https:\/\/[^/]+$/);
  assert.notEqual(widgetOrigin, apiOrigin);
});

test('script-src is self, unsafe-inline, cal.com and the widget origin — in every copy', async (t) => {
  for (const [i, policy] of copies.entries()) {
    await t.test(`copy ${i + 1}`, () => {
      assert.deepEqual(sorted(directives(policy).get('script-src')), ["'self'", "'unsafe-inline'", 'https://cal.com', widgetOrigin].sort());
    });
  }
});

test('font-src is self, data: and the widget origin — in every copy', async (t) => {
  for (const [i, policy] of copies.entries()) {
    await t.test(`copy ${i + 1}`, () => {
      assert.deepEqual(sorted(directives(policy).get('font-src')), ["'self'", 'data:', widgetOrigin].sort());
    });
  }
});

test('connect-src is what the site allowed before plus the API origin — in every copy', async (t) => {
  for (const [i, policy] of copies.entries()) {
    await t.test(`copy ${i + 1}`, () => {
      assert.deepEqual(sorted(directives(policy).get('connect-src')), ["'self'", 'https://api.resend.com', 'https://*.supabase.co', 'https://cal.com', apiOrigin].sort());
    });
  }
});

test('every other directive is as it was before the widget', async (t) => {
  const before: Record<string, string[]> = {
    'default-src': ["'self'"],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'https:'],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  for (const [i, policy] of copies.entries()) {
    await t.test(`copy ${i + 1}`, () => {
      const d = directives(policy);
      const known = new Set([...Object.keys(before), 'script-src', 'font-src', 'connect-src', 'frame-src']);
      assert.deepEqual([...d.keys()].filter((k) => !known.has(k)), [], 'a directive the contract does not know');
      for (const [name, tokens] of Object.entries(before)) assert.deepEqual(sorted(d.get(name)), [...tokens].sort(), name);
    });
  }
});

// TYL-VIDEO-COMPARE: the one new origin of frame-src is the player of the home-page video, in the privacy-enhanced mode, and in every copy.
const videoOrigin = new URL(HOME_VIDEO.embedUrl).origin;
test('frame-src is cal.com and the origin of the video player — in every copy and on the answer of /', async (t) => {
  assert.equal(videoOrigin, 'https://www.youtube-nocookie.com', 'the player is the privacy-enhanced one');
  for (const [i, policy] of copies.entries()) {
    await t.test(`copy ${i + 1}`, () => {
      assert.deepEqual(sorted(directives(policy).get('frame-src')), ['https://cal.com', videoOrigin].sort());
    });
  }
  await t.test('the answer of /', () => {
    const answered = respond(loadRoutes(), '/').headers['content-security-policy']!;
    assert.ok(directives(answered).get('frame-src')?.has(videoOrigin), 'the page that holds the video does not allow its player');
  });
});

// A guard of the headers the player needs (underPolicy puts on neither): the YouTube player wants a Referer, and `allow` of the iframe
// cannot give more than the page has.
test('the headers of / do not take from the player the referrer, autoplay or the full screen', () => {
  const h = respond(loadRoutes(), '/').headers;
  assert.equal(h['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.doesNotMatch(h['permissions-policy'] ?? '', /(?:autoplay|fullscreen|encrypted-media|picture-in-picture)=\(\)/);
  assert.doesNotMatch(h['cross-origin-embedder-policy'] ?? '', /require-corp/);
});
