// The language of a page and the pairs of pages that translate each other (TY-PL-SECTION). ONE source: the prefix of the address, `/pl` and what lies under it.
// A pure module on purpose: no Angular and no SeoService (node:test cannot load them, schemas.spec.ts:9-12); TranslationService, SeoService, the sitemap generator and the tests all read it.
// German and Russian are out of scope on typelessity.com (strategy, founder 21.11): the union stays `'en' | 'pl'`.

export const LANGS = ['en', 'pl'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG = 'en' as const satisfies Lang;

export const SITE_ORIGIN = 'https://typelessity.com';

/** `og:locale` of a page, by its language. */
export const OG_LOCALE: Record<Lang, string> = { en: 'en_US', pl: 'pl_PL' };

export type HreflangValue = Lang | 'x-default';
export interface Alternate {
  hreflang: HreflangValue;
  /** Fully qualified, the same form as the canonical address of the page. */
  href: string;
}

/** The address of a path on the site, as `<link rel="canonical">`, `og:url`, hreflang and the sitemap write it: the home page without a trailing slash. */
export function absoluteUrl(path: string): string {
  return `${SITE_ORIGIN}${path === '/' ? '' : path}`;
}

/** The path of an address with no query and no fragment (a campaign link `/pl?utm_source=x` is the page `/pl`). */
function pathOnly(path: string): string {
  return path.split(/[?#]/, 1)[0];
}

/** The language of the page at this path: Polish for `/pl` and everything under it, English for the rest (`/plan`, `/pl-x`, `/PL` and `/blog/pl` are English). */
export function langOfPath(path: string): Lang {
  const p = pathOnly(path);
  return p === '/pl' || p.startsWith('/pl/') ? 'pl' : 'en';
}

/**
 * The hreflang records of the page at `path`: its English page, its Polish page and `x-default` (the English page; the site has no page that lets one choose a language).
 * Only a REAL pair names itself: the home page and the Polish hub (the hub is the Polish page of the site, it exists whatever articles it lists), the page for web developers and its
 * Polish page, and an article that exists in both languages under the same slug. A page with no twin names none: Google wants a return link on every page of a pair, and a record that points to a missing address is an annotation on a 404.
 */
export function alternatesFor(path: string, enSlugs: readonly string[], plSlugs: readonly string[]): Alternate[] {
  const p = pathOnly(path);
  let en: string;
  let pl: string;
  if (p === '/' || p === '/pl') {
    en = '/';
    pl = '/pl';
  } else if (p === '/for-web-developers' || p === '/pl/dla-tworcow-stron') {
    // a pair under two different addresses (TY-FSR-WEBDEV-PAGE)
    en = '/for-web-developers';
    pl = '/pl/dla-tworcow-stron';
  } else {
    const m = /^(?:\/pl)?\/blog\/([^/]+)$/.exec(p);
    if (!m || !enSlugs.includes(m[1]) || !plSlugs.includes(m[1])) return [];
    en = `/blog/${m[1]}`;
    pl = `/pl/blog/${m[1]}`;
  }
  return [
    { hreflang: 'en', href: absoluteUrl(en) },
    { hreflang: 'pl', href: absoluteUrl(pl) },
    { hreflang: 'x-default', href: absoluteUrl(en) },
  ];
}

/**
 * The line of the switch in the footer: where a visitor of a page of language `from` goes to read the other language. The twin that the page itself names (its `hreflang` record), else the entrance of
 * that language (`/pl` from an English page, `/` from a Polish one): the link never leads to a page that is not there, and it is the same address that `<link rel="alternate">` names.
 */
export function switchTarget(from: Lang, alternates: readonly Alternate[]): { lang: Lang; path: string } {
  const lang: Lang = from === 'pl' ? 'en' : 'pl';
  const twin = alternates.find((a) => a.hreflang === lang);
  const path = twin ? twin.href.slice(SITE_ORIGIN.length) || '/' : lang === 'pl' ? '/pl' : '/';
  return { lang, path };
}

export type PluralForm = 'one' | 'few' | 'many';

/**
 * The form of a counted noun («1 artykuł · 3 artykuły · 5 artykułów»): Polish has three (CLDR), English keeps what the site always printed — «piece» for 1, «pieces» for the rest.
 * A number the rule gives no form for (a fraction, `other`) takes the last form.
 */
export function pluralForm(lang: Lang, n: number): PluralForm {
  if (lang === 'en') return n === 1 ? 'one' : 'many';
  const form = new Intl.PluralRules('pl').select(n);
  return form === 'one' || form === 'few' ? form : 'many';
}

/** Where the blog of a language lives: the page that lists it (`hub`) and the folder of its articles (`base`). English: the list is `/blog`, Polish: the list is the hub `/pl`. */
export function blogPaths(lang: Lang): { hub: string; base: string } {
  return lang === 'pl' ? { hub: '/pl', base: '/pl/blog' } : { hub: '/blog', base: '/blog' };
}
