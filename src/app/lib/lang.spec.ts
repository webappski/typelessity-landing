import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, langOfPath, alternatesFor, pluralForm, blogPaths, switchTarget } from './lang';
import { EN_SLUGS as EN_REAL, PL_SLUGS as PL_REAL } from './blog-slugs.generated';
import { BOTH_PAIRS, POLISH_ONLY_PAIRS } from '../../../e2e/comparison-pairs';

// TY-PL-SECTION (L1–L3): the language of a page has ONE source, the prefix of its address, and the hreflang pairs are drawn from that same module.
// The module is pure (no Angular, no SeoService), so these run under node:test. The slugs are synthetic: «a» is in both languages, «b» only in English, «c» only in Polish.
const SITE = 'https://typelessity.com';
const EN_SLUGS = ['a', 'b'];
const PL_SLUGS = ['a', 'c'];
const alt = (path: string) => alternatesFor(path, EN_SLUGS, PL_SLUGS);

test('L1: only /pl and what lies under it is Polish; a path that merely starts with the letters «pl» is English; a query or a fragment does not change the language', () => {
  const polish = ['/pl', '/pl/', '/pl/blog/x', '/pl?utm_source=a', '/pl#x', '/pl/?a=b#c'];
  const english = ['/', '/blog', '/blog/x', '/plan', '/pl-x', '/PL', '/blog/pl', '/pricing?next=/pl', '/#/pl', ''];
  for (const p of polish) assert.equal(langOfPath(p), 'pl', p);
  for (const p of english) assert.equal(langOfPath(p), 'en', p);
});

test('L2a: the home page and the Polish hub are a pair of each other whatever the articles are: three records, English first, x-default is the English page', () => {
  const want = [
    { hreflang: 'en', href: SITE },
    { hreflang: 'pl', href: `${SITE}/pl` },
    { hreflang: 'x-default', href: SITE },
  ];
  assert.deepEqual(alt('/'), want);
  assert.deepEqual(alt('/pl'), want);
  assert.deepEqual(alternatesFor('/', [], []), want);
  assert.deepEqual(alternatesFor('/pl', [], []), want);
  assert.deepEqual(alt('/?utm_source=a'), want);
  assert.deepEqual(alt('/pl?utm_source=a'), want);
});

test('L2b: an article that exists in both languages is a pair; both pages list the same three records, every address fully qualified', () => {
  const want = [
    { hreflang: 'en', href: `${SITE}/blog/a` },
    { hreflang: 'pl', href: `${SITE}/pl/blog/a` },
    { hreflang: 'x-default', href: `${SITE}/blog/a` },
  ];
  assert.deepEqual(alt('/blog/a'), want);
  assert.deepEqual(alt('/pl/blog/a'), want);
});

test('L2c: a page without a twin names none: an English-only article, a Polish-only article, the lists, the other pages and a slug that only starts like a pair', () => {
  for (const p of ['/blog/b', '/pl/blog/c', '/blog', '/pricing', '/faq', '/pl/blog', '/pl/pricing', '/blog/zzz', '/pl/blog/zzz', '/blog/a/extra', '/blog/ab', '/pl/blog/ab', '/plan']) {
    assert.deepEqual(alt(p), [], p);
  }
});

test('L2d: every record is one of en, pl, x-default (no region, no other language) and a fully-qualified address', () => {
  for (const p of ['/', '/pl', '/blog/a', '/pl/blog/a']) {
    assert.equal(alt(p).length, 3, `${p}: the pair is drawn (the loop below must not run over nothing)`);
    for (const r of alt(p)) {
      assert.ok(['en', 'pl', 'x-default'].includes(r.hreflang), `${p}: ${r.hreflang}`);
      assert.match(r.href, /^https:\/\/typelessity\.com(\/[^?#\s]*)?$/, p);
    }
  }
});

test('L3: the languages of the site are English and Polish and nothing else (German and Russian are out of scope)', () => {
  assert.deepEqual([...LANGS], ['en', 'pl']);
});

test('L4 (C3a): a counted noun has three forms in Polish and two in English (English keeps its «piece / pieces»: one only for 1)', () => {
  const pl = (ns: number[]) => ns.map((n) => pluralForm('pl', n));
  assert.deepEqual(pl([1]), ['one']);
  assert.deepEqual(pl([2, 3, 4, 22, 23, 24, 32, 102, 24003]), Array(9).fill('few'));
  assert.deepEqual(pl([0, 5, 11, 12, 13, 14, 15, 21, 25, 31, 100, 101, 112, 113, 114, 1000, 24113]), Array(17).fill('many'));
  assert.equal(pluralForm('en', 1), 'one');
  assert.deepEqual([0, 2, 3, 5, 22].map((n) => pluralForm('en', n)), Array(5).fill('many'));
});

test('L5 (C3a): where the blog of a language lives: English at /blog (list and articles), Polish hub at /pl and Polish articles under /pl/blog', () => {
  assert.deepEqual(blogPaths('en'), { hub: '/blog', base: '/blog' });
  assert.deepEqual(blogPaths('pl'), { hub: '/pl', base: '/pl/blog' });
  for (const l of LANGS) assert.equal(langOfPath(blogPaths(l).hub), l, `${l}: the hub is a page of its own language`);
});

test('L2e (TY-FSR-WEBDEV-PAGE): the page for web developers and its Polish page are a pair under different addresses; a path that only resembles one names none', () => {
  const want = [
    { hreflang: 'en', href: 'https://typelessity.com/for-web-developers' },
    { hreflang: 'pl', href: 'https://typelessity.com/pl/dla-tworcow-stron' },
    { hreflang: 'x-default', href: 'https://typelessity.com/for-web-developers' },
  ];
  for (const p of ['/for-web-developers', '/pl/dla-tworcow-stron', '/for-web-developers?utm_source=webdev', '/pl/dla-tworcow-stron#x']) assert.deepEqual(alt(p), want, p);
  assert.deepEqual(switchTarget('en', alt('/for-web-developers')), { lang: 'pl', path: '/pl/dla-tworcow-stron' });
  assert.deepEqual(switchTarget('pl', alt('/pl/dla-tworcow-stron')), { lang: 'en', path: '/for-web-developers' });
  for (const p of ['/for-web-developers-x', '/pl/for-web-developers', '/dla-tworcow-stron', '/pl/dla-tworcow-stron/x']) assert.deepEqual(alt(p), [], p);
});

test('L6 (C4): the switch of the footer leads to the twin that the page names; a page with no twin leads to the entrance of the other language; the home page has no trailing slash to cut off', () => {
  // an article that exists in both languages (a): each side leads to the other
  assert.deepEqual(switchTarget('en', alt('/blog/a')), { lang: 'pl', path: '/pl/blog/a' });
  assert.deepEqual(switchTarget('pl', alt('/pl/blog/a')), { lang: 'en', path: '/blog/a' });
  // the home page and the hub are a pair: the English side of it is the address with no path at all, and the link must still be `/`, not an empty string
  assert.deepEqual(switchTarget('en', alt('/')), { lang: 'pl', path: '/pl' });
  assert.deepEqual(switchTarget('pl', alt('/pl')), { lang: 'en', path: '/' });
  // no twin (an article of one language, a page of the site that is English only, the 404 page): the entrance of the other language
  assert.deepEqual(switchTarget('en', alt('/blog/b')), { lang: 'pl', path: '/pl' });
  assert.deepEqual(switchTarget('en', []), { lang: 'pl', path: '/pl' });
  assert.deepEqual(switchTarget('pl', alt('/pl/blog/c')), { lang: 'en', path: '/' });
  assert.deepEqual(switchTarget('pl', []), { lang: 'en', path: '/' });
});

// A11 (2026-11-26, FL-172): the first article that exists in both languages under ONE slug. The synthetic slugs above hold the logic of the pair; this holds the data the site is built from
// (the thin slug lists that `tools/build-blog-index.ts` writes from the two folders of articles): the comparison article is a pair, a pair draws the same three records on both of its pages and
// a switch to the twin, and an article of one language only draws nothing and its switch leads to the entrance of the other language. Before A11 `EN_SLUGS ∩ PL_SLUGS` was empty and every
// line about a pair ran over nothing.
// Pairs of the TYL release (the list of e2e/comparison-pairs.ts): every pair article that exists in both languages joins the comparison here, and the three sets (both languages, Polish only,
// English only) are the ones the list names, not whatever the folders hold. Since the English Famulor text is in the repo no Polish article is without an English twin, so the control
// «a Polish-only article draws nothing and its switch leads to the home page» is no longer in the real data; it stays held by the synthetic slugs above (`alt('/pl/blog/c')`) and by the loop
// below, which runs over every Polish-only slug the list names the day one exists (e2e/pl-section.spec.ts P8b holds the footer of the built page the same way).
test('L7 (A11): in the real slug lists best-ai-booking-widgets-2026 and every pair the list names for both languages are pairs; every pair draws hreflang and the switch to its twin, every other article draws none', () => {
  const PAIR = 'best-ai-booking-widgets-2026';
  const both = EN_REAL.filter((s) => PL_REAL.includes(s));
  assert.ok(both.includes(PAIR), `${PAIR} is not in both lists (en ${EN_REAL.length}, pl ${PL_REAL.length})`);
  assert.deepEqual([...both].sort(), [PAIR, ...BOTH_PAIRS.map((p) => p.slug)].sort(), 'the slugs that exist in both languages are the comparison and the pairs the list names for both');
  for (const s of both) {
    const want = [
      { hreflang: 'en', href: `${SITE}/blog/${s}` },
      { hreflang: 'pl', href: `${SITE}/pl/blog/${s}` },
      { hreflang: 'x-default', href: `${SITE}/blog/${s}` },
    ];
    assert.deepEqual(alternatesFor(`/blog/${s}`, EN_REAL, PL_REAL), want, `/blog/${s}`);
    assert.deepEqual(alternatesFor(`/pl/blog/${s}`, EN_REAL, PL_REAL), want, `/pl/blog/${s}`);
    assert.deepEqual(switchTarget('en', alternatesFor(`/blog/${s}`, EN_REAL, PL_REAL)), { lang: 'pl', path: `/pl/blog/${s}` }, `the switch of /blog/${s}`);
    assert.deepEqual(switchTarget('pl', alternatesFor(`/pl/blog/${s}`, EN_REAL, PL_REAL)), { lang: 'en', path: `/blog/${s}` }, `the switch of /pl/blog/${s}`);
  }
  const polishOnly = PL_REAL.filter((s) => !both.includes(s));
  const englishOnly = EN_REAL.filter((s) => !both.includes(s));
  assert.deepEqual([...polishOnly].sort(), POLISH_ONLY_PAIRS.map((p) => p.slug).sort(), 'the Polish articles with no English twin are the ones the list names');
  assert.ok(englishOnly.length >= 1, 'the control exists: an English-only article');
  for (const s of polishOnly) {
    assert.deepEqual(alternatesFor(`/pl/blog/${s}`, EN_REAL, PL_REAL), [], `/pl/blog/${s} has no twin`);
    assert.deepEqual(switchTarget('pl', alternatesFor(`/pl/blog/${s}`, EN_REAL, PL_REAL)), { lang: 'en', path: '/' }, `the switch of /pl/blog/${s} leads to the home page`);
  }
  for (const s of englishOnly) {
    assert.deepEqual(alternatesFor(`/blog/${s}`, EN_REAL, PL_REAL), [], `/blog/${s} has no twin`);
    assert.deepEqual(switchTarget('en', alternatesFor(`/blog/${s}`, EN_REAL, PL_REAL)), { lang: 'pl', path: '/pl' }, `the switch of /blog/${s} leads to the Polish hub`);
  }
});
