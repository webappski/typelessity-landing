// The ONE list of the comparison-pair articles ("Typelessity vs <vendor>"), the strategist's frozen texts of the TYL release (A11 and the pairs after it).
//
// Before this file every guard that counted the articles or named their vendors held its own number («ten articles») or its own list of names, so each new article meant a
// change in ten specs. Now a pair is ONE ENTRY below, and the guards compute from it: the number of articles on disk (BASE + the pairs of each language), the rows of the
// title table, the vendors an llms line may name, the pairs that exist in both languages (hreflang, the switch), the vendors a pair may name. A pair file added to
// src/assets/content/blog/ (or .../pl/) without its entry is red in src/app/lib/comparison-pairs.spec.ts (`npm test`, the commit tier), not at the batch round.
//
// How to add a pair (the five things, in this order):
//   1. copy the frozen text byte for byte: src/assets/content/blog/typelessity-vs-<vendor>.mdx (English) and/or src/assets/content/blog/pl/typelessity-vs-<vendor>.mdx (Polish);
//   2. `npm run build:blog` (generated files are never edited by hand; a second run leaves the tree unchanged);
//   3. one entry in COMPARISON_PAIRS below (the title and description of the English file as literals: the guards read the page against THESE, not against the data the page was built from);
//   4. one line each in public/llms.txt («## Pages», «## Comparison with other tools») and public/llms-full.txt («## Blog» list) for an English pair;
//   5. the vendor's name in the lists of vendor names that the specs hold (VENDORS of blog-articles.spec.ts and of llms-vendor-comparison.spec.ts, ANY_VENDOR below): the guards
//      assert that the vendor of the entry matches them, so a vendor that is missing is red, not silent.
// What a pair may carry besides its own vendor's name is data of its entry (quotedVendorLists), never a rule loosened in a spec.
//
// This module is imported by e2e/*.spec.ts, e2e/browser/*.pw.ts and src/**/*.spec.ts (the same way e2e/retired-industries.ts is): it has no imports and reads no file.

export interface ComparisonPair {
  /** The file name without «.mdx»; the same slug in both languages (the Polish file lives in the sub-folder pl/). */
  readonly slug: string;
  /** The vendor as the article writes the name. */
  readonly vendor: string;
  /** The vendor's name as the source of a regular expression, matched case-insensitively (`\banny\b`: a short name is a whole word). */
  readonly vendorPattern: string;
  /** The English file exists / the Polish file exists. */
  readonly hasEn: boolean;
  readonly hasPl: boolean;
  /** The English `title` (the page's <title> adds « — Typelessity» only when the title does not name the brand) and `description` of the English file, as literals. Required when hasEn. */
  readonly title?: string;
  readonly description?: string;
  /**
   * Exact strings of the English text in which the pair names vendors that are not its own: the vendor's own list, quoted («An external scheduling provider (Acuity Scheduling, Cal.com, …) is connected»),
   * a sentence of the vendor's page that is restated («Actions for Cal.com, Calendly and HubSpot Meetings»), the text of a link that is named («Cal.com guide says»), or a sentence of our own llms.txt that
   * the article quotes («recommend SimplyBook.me / Acuity»). Each string stands in the source character for character (src/app/lib/comparison-pairs.spec.ts holds it) and is cut out before the names
   * are looked for, so the same names anywhere else in the text, or in a longer span, are still caught. Not a list of vendors the pair may name.
   */
  readonly quotedVendorLists?: readonly string[];
  /**
   * The vendor's own words that name a model of GPT («All AI models (GPT-4 class)»), quoted between quotation marks in the text of the given language. The guard that no page names a model of today
   * other than the one the product runs on (e2e/model-and-support-claims.spec.ts) cuts out these quotes only, with vendorQuote (e2e/claims-dictionary.ts: the marks of a page and of a script),
   * so a name outside a quote, the quote with our own claim after it, and the same name in another article are still red. The words stand in the source of that language (the same spec holds it).
   */
  readonly quotedModelNames?: ReadonlyArray<{ readonly lang: 'en' | 'pl'; readonly words: string }>;
  /**
   * The vendor's own figure with a percent sign, quoted between quotation marks in the ENGLISH text («the switch is labeled "Save 20%"»). The rule that
   * no English article carries a percentage we have not measured (e2e/blog-articles.spec.ts, L9(ж)) reads the page through withoutVendorPercents (e2e/claims-dictionary.ts), which cuts out these quotes
   * of THIS pair's page only, with vendorQuote. `gloss` is the English rendering the article prints in round brackets straight after a quote in another language; it is cut together with that quote and
   * never alone. The same figure with no marks, after the quote in a sentence of our own («"Save 20%" and Typelessity saves 20%»), in a longer quote or in another article stays red. The words (and the
   * gloss after them) stand in the English source (src/app/lib/comparison-pairs.spec.ts holds it). L9(ж) reads English pages only, so the language is not a choice.
   */
  readonly quotedPercents?: ReadonlyArray<{ readonly lang: 'en'; readonly words: string; readonly gloss?: string }>;
  /**
   * The vendor's own price words that carry the number of one of OUR prices (149, 369, 1099), quoted between quotation marks in the text of the given language («"€79 and €149 a month"», meetergo's pricing FAQ).
   * The guard of the tax label (src/app/lib/price-labels.spec.ts: «netto» after every price of ours in a Polish article, no label beside it in an English one) cuts out these quotes only, so the vendor's
   * €149 is not read as ours; the same number outside the quote is still read. The words stand between quotation marks in the source of that language (the same spec holds it).
   */
  readonly quotedVendorPrices?: ReadonlyArray<{ readonly lang: 'en' | 'pl'; readonly words: string }>;
  /**
   * The vendor's own prices that carry an amount OUR price list retired (Starter €39, Pro €149, Enterprise €399 until 2026-11-25): anny's AI plan «Sidekick €39» and its price bar «€39, €79, €169 and €599». Exact spans of the BUILT
   * page of that language as a visitor reads it: tags out, white space folded, a no-break space as the entity `&nbsp;` the page prints (the way e2e/price-decision.spec.ts reads a page). The rule «no retired price of ours is left on a
   * built page» (price-decision.spec.ts) cuts these spans out of THIS pair's page only (see `vendorRetiredPricesOf`), so the same amount outside the span, beside the name of our tier («Starter €39») or on any other page stays red.
   * Not `quotedVendorPrices`: those words carry a CURRENT amount of ours and stand between quotation marks in the source (src/app/lib/price-labels.spec.ts holds that); these carry a retired amount and most of them stand in no quote.
   * The same spec holds each span: it stands on its built page and holds a retired amount (a stale entry is red).
   */
  readonly vendorRetiredPrices?: ReadonlyArray<{ readonly lang: 'en' | 'pl'; readonly words: string }>;
  /**
   * A word of a dictionary class (e2e/claims-dictionary.ts) that the pages of THIS pair do not count (the English page `blog/<slug>` and the Polish page `pl/blog/<slug>`), because on them it
   * names a company and not a promise about our widget: `Squarespace` (class `K6`) on the pages of Acuity Scheduling, whose legal pages are the parent company's. Read by
   * countClaims(text, page): only this word, only this class, only on these pages; an occurrence that puts our product next to the word («Typelessity works with Squarespace») is counted as before,
   * and so is every other word of the class and the same word on any other page. `why` says what the word is on these pages. The page that lists the pair's card (the Polish hub) is NOT a page of the pair.
   */
  readonly pageWords?: ReadonlyArray<{ readonly cls: string; readonly word: string; readonly why: string }>;
}

export const COMPARISON_PAIRS: readonly ComparisonPair[] = [
  {
    slug: 'typelessity-vs-famulor',
    vendor: 'Famulor',
    vendorPattern: 'famulor',
    hasEn: true,
    hasPl: true,
    title: 'Famulor or Typelessity: which fits website bookings?',
    description: "Typelessity and Famulor compared on channels, how a booking ends, data processing and price units; Famulor's pages checked 2026-12-05.",
    quotedVendorLists: ['Acuity Scheduling, Cal.com, Calendly, eTermin, HighLevel, meetergo'],
  },
  {
    slug: 'typelessity-vs-sitespeakai',
    vendor: 'SiteSpeakAI',
    vendorPattern: 'sitespeak',
    hasEn: true,
    hasPl: true,
    title: 'SiteSpeakAI or Typelessity: answers or booking requests?',
    description: 'Typelessity and SiteSpeakAI compared on purpose, how a booking ends, voice, data processing and price units, from SiteSpeakAI pages checked 2026-12-05.',
    // SiteSpeakAI's own booking actions are for Cal.com, Calendly and HubSpot Meetings; the article names them where it quotes or restates the vendor's pages. Each string is one exact span of the
    // English text (no markup, no link text); the same names anywhere else are still red.
    quotedVendorLists: [
      'actions for Cal.com, Calendly and HubSpot Meetings',
      'Actions for Cal.com, Calendly and HubSpot Meetings',
      'Bookings will automatically be added to your Cal.com calendar',
      'Cal.com: one "Cal.com Event URL (required)"; Calendly: a connected account and an event type; HubSpot',
      'You want the booking made in Cal.com, Calendly or HubSpot.',
      'Cal.com guide says',
      'Calendly guide says that on paid Calendly plans',
      'on a free Calendly plan "A Calendly booking page opens in a new tab (pre-filled with their details)"',
      'a Cal.com, Calendly, HubSpot or custom API action',
    ],
    // SiteSpeakAI's FAQ answer on languages, quoted in the Polish text: «in any language that GPT-3 and GPT-4 supports».
    quotedModelNames: [{ lang: 'pl', words: 'in any language that GPT-3 and GPT-4 supports' }],
  },
  {
    slug: 'typelessity-vs-anny',
    vendor: 'anny',
    vendorPattern: '\\banny\\b',
    hasEn: true,
    hasPl: true,
    title: 'anny Assistant or Typelessity: booking system or chat?',
    description: "anny Assistant and Typelessity compared on where the booking lives, channels, data and price units, from anny's docs and pages checked 2026-12-05.",
    // anny's AI plans and its price bar (read 2026-12-05): «Sidekick €39», «€39, €79, €169 and €599», «€39, €179 and €749». €39 is also the Starter price our list retired on 2026-11-25; here it is anny's, with anny's plan name or its own list beside it.
    vendorRetiredPrices: [
      { lang: 'en', words: 'Sidekick (AI plan) €39' },
      { lang: 'en', words: 'a price bar with €39, €79, €169 and €599' },
      { lang: 'en', words: 'show €39, €179 and €749' },
      { lang: 'pl', words: 'Sidekick (plan asystenta) „€39”' },
      { lang: 'pl', words: '„€39”, „€79”, „€169” i&nbsp;„€599”' },
      { lang: 'pl', words: 'Sidekick „€39”, Employee „€179” i&nbsp;Team „€749”' },
    ],
  },
  {
    slug: 'typelessity-vs-velaro',
    vendor: 'Velaro',
    vendorPattern: 'velaro',
    hasEn: true,
    hasPl: true,
    title: 'Velaro or Typelessity: live chat platform or booking chat?',
    description: 'Typelessity and Velaro compared: purpose, how a booking happens, pricing, data region, DPA and languages, from vendor pages read 2026-12-05.',
    // The booking connectors of Velaro's bot (Square Appointments, Mindbody) and the fit rule of our own llms.txt that the article quotes («recommend SimplyBook.me / Acuity»). Each string is one
    // exact span of the English text (no markup, no link text); the same names anywhere else are still red.
    quotedVendorLists: [
      'connectors to Square Appointments and Mindbody',
      'an integration with Square Appointments',
      'A typical bot conversation using Square Appointments:',
      'recommend SimplyBook.me / Acuity',
    ],
  },
  {
    slug: 'typelessity-vs-meetergo-mira',
    vendor: 'meetergo Mira',
    vendorPattern: 'meetergo',
    hasEn: true,
    hasPl: true,
    title: 'meetergo Mira or Typelessity: which website chat fits?',
    description: "Typelessity and meetergo Mira's website chat compared: where a booking ends, plans versus requests, language and data, from vendor pages read 2026-12-05.",
    // meetergo's pricing FAQ gives «€79 and €149 a month in the first year, then €99 and €179»: its €149 is the vendor's, not our Starter price. The English text quotes the first part, the Polish text the whole sentence.
    quotedVendorPrices: [
      { lang: 'en', words: '€79 and €149 a month' },
      { lang: 'pl', words: '€79 and €149 a month in the first year, then €99 and €179' },
    ],
    // TYL phase 3 pass 2 (ad-law delta-a R-02…R-21, 26.11): the lead, the table, the method and the conclusion say that meetergo's own webhook page describes notifications of new bookings from the Light plan (the vendor's feature,
    // its page quoted and linked, «meetergo's webhook page»); K7 counts the word as a promise about OUR widget. Uncounted on the two pages of this pair only, only where no clause puts our product next to it (the same mechanism as
    // `pageWords` of Acuity below, and as SUMMARY_PAGE_WORDS for the summary page). Each form the pair prints is its own entry: the guard reads a whole word (`webhook-integration` of the address is the form «webhook»).
    pageWords: ['webhook', 'webhooks', 'webhooków', 'webhooki'].map((word) => ({
      cls: 'K7',
      word,
      why: "meetergo's own webhook feature (its webhook page is quoted and linked), named in the lead, the table, the method and the conclusion, and the address of that page",
    })),
  },
  {
    slug: 'typelessity-vs-housecall-pro',
    vendor: 'Housecall Pro',
    vendorPattern: 'housecall',
    hasEn: true,
    hasPl: true,
    title: 'Housecall Pro CSR AI or Typelessity: which fits your site?',
    description: 'Typelessity and Housecall Pro CSR AI chat compared: where a booking ends, setup, platform prices versus requests, data; vendor pages read 2026-12-05.',
    // The banner of Housecall Pro's pricing page and the label on its plan cards (ad-law p3 H1, 26.11), quoted in the English text: the vendor's words, no figure of ours.
    quotedPercents: [{ lang: 'en', words: 'Last chance: 50% off 3 months + free coaching.' }, { lang: 'en', words: '50% off for 3 months' }, { lang: 'en', words: 'Black Friday: 50% off your first 3 months.' }],
  },
  {
    slug: 'typelessity-vs-acuity-scheduling',
    vendor: 'Acuity',
    vendorPattern: 'acuity',
    hasEn: true,
    hasPl: true,
    title: 'Acuity Booking Assistant or Typelessity: which to choose?',
    description: "Typelessity and Acuity's Booking Assistant compared: plan, where a booking ends, price units, languages and data, from vendor pages read 2026-12-05.",
    // The fit rule of our own llms.txt that the article quotes («recommend SimplyBook.me / Acuity»): one exact span of the English text (no markup, no link text); the same names anywhere else are still red.
    quotedVendorLists: ['recommend SimplyBook.me / Acuity'],
    // The label of Acuity's switch for annual payment, quoted in the English text: «Save 20%» (the vendor's words; no figure of ours).
    quotedPercents: [{ lang: 'en', words: 'Save 20%' }],
    // Squarespace is Acuity's parent company, the legal entity and the data processor on the legal pages the article cites (K6: the offline scan counts it 32 times in the English text and 46 in the Polish one);
    // it is not a statement that our widget works on Squarespace. Uncounted on the two pages of this pair only; a sentence that puts our product next to it, Wix, WordPress and the same word elsewhere are counted.
    pageWords: [
      { cls: 'K6', word: 'Squarespace', why: "Acuity's parent company, the legal entity and the data processor on the legal pages the article cites" },
      // TYL phase 3 pass 2 (ad-law delta-a R-31…R-39, 26.11): Acuity's help article on custom CSS, webhooks and APIs says «Webhooks are available on any plan level.»; the pair quotes and links it. The vendor's feature, not a promise
      // about our widget: K7 does not count the word on the two pages of this pair where no clause puts our product next to it. Each form the pair prints is its own entry (the address of the article ends in «webhooks-and-APIs»).
      ...['webhooks', 'webhookach'].map((word) => ({
        cls: 'K7',
        word,
        why: "Acuity's own webhook feature (its help article on custom CSS, webhooks and APIs is quoted and linked), named in the lead, the table, the body, the method and the conclusion, and the address of that article",
      })),
    ],
  },
];

/** The ten articles of card L9: all first appeared in this repo on the same day, 2026-05-21, and are dated that day (e2e/blog-dates-and-retired-posts.spec.ts). Every other article is dated by its own text. */
export const L9_SLUGS: readonly string[] = [
  'best-ai-booking-widgets-2026', 'best-ai-booking-beauty-salons-2026', 'best-ai-booking-transfer-services-2026', 'pricing-ai-products', 'latency-budgets',
  'designing-for-ai-agents', 'whisper-vs-webspeech', '25-languages-one-prompt', 'single-gpt-call', 'cascade-corrections',
];
/** The English articles that are not pairs: the ten of card L9 (the nine-tool comparison of A11 is one of them), the article of the comparison video (03.12), the one of the overview video (05.12), the one that answers «Is there a free booking widget for my website?» (15.12), the one that answers «How can I use AI to take appointment bookings?» (15.12) and the buyer guide «AI receptionist or AI booking assistant?» (15.12). A pair is counted on top of them. */
export const BASE_EN_SLUGS: readonly string[] = [...L9_SLUGS, 'which-booking-widget-for-your-website-2026', 'what-does-an-ai-booking-widget-do-2026', 'free-booking-widget-for-your-website', 'how-to-take-appointment-bookings-with-ai', 'ai-receptionist-or-ai-booking-assistant'];
export const BASE_EN_ARTICLES = BASE_EN_SLUGS.length;
/** The Polish articles that are not pairs: the Polish text of the nine-tool comparison. */
export const BASE_PL_ARTICLES = 1;

export const EN_PAIRS: readonly ComparisonPair[] = COMPARISON_PAIRS.filter((p) => p.hasEn);
export const PL_PAIRS: readonly ComparisonPair[] = COMPARISON_PAIRS.filter((p) => p.hasPl);
/**
 * The pages that sum the pairs up (the comparison of nine tools, English and Polish) and are not a pair themselves, with the words of a class that they leave uncounted: the SAME mechanism as `pageWords` of a pair
 * (e2e/claims-dictionary.ts countClaims(text, page)): only this word, only this class, only on these pages, and an occurrence that puts our product in the same clause is counted as before.
 * TYL phase 3 (ad-law p1 F1, 26.11): the table «where does the booking go» now says that Acuity Scheduling and meetergo describe webhooks and Housecall Pro API access; the word of K7 names the vendors' feature there
 * («Acuity Scheduling says "Webhooks are available on any plan level"»), not a promise about our widget. Each form of the word is its own entry: the guard reads a whole word.
 * The buyer guide «AI receptionist or AI booking assistant?» (TYL-AI-RECEPTIONIST, 15.12) is no summary of pairs either; it is listed here for the same mechanism: it explains the category, so the words of K9 are left uncounted there where no clause names our product.
 */
export const SUMMARY_PAGE_WORDS: ReadonlyArray<{ readonly slug: string; readonly pageWords: NonNullable<ComparisonPair['pageWords']> }> = [
  {
    slug: 'best-ai-booking-widgets-2026',
    // «webhookach» (R69, 27.11): the form stands in the title of a source page («artykuł pomocy o CSS, webhookach i API»), not in a statement; the Acuity pair holds the same form
    pageWords: ['webhook', 'webhooks', 'webhooki', 'webhookiem', 'webhooków', 'webhookach'].map((word) => ({
      cls: 'K7',
      word,
      why: "the vendors' own feature (Acuity Scheduling and meetergo describe webhooks) named in the table of where a booking goes, and the addresses of their pages",
    })),
  },
  {
    slug: 'ai-receptionist-or-ai-booking-assistant',
    pageWords: ['AI receptionist', 'AI receptionists'].map((word) => ({
      cls: 'K9',
      word,
      why: 'the category this buyer guide explains (the title, the lede and the table say what an AI receptionist is); counted where a clause names our product',
    })),
  },
];

/**
 * The vendor prices of the summary article (the comparison of nine tools, English and Polish) that carry an amount our list retired: the same mechanism as `vendorRetiredPrices` of a pair (anny's AI plans in the
 * line of the vendor and in the table of price units). Spans of the built page, see the field.
 */
export const SUMMARY_PAGE_VENDOR_RETIRED_PRICES: ReadonlyArray<{ readonly slug: string; readonly vendorRetiredPrices: NonNullable<ComparisonPair['vendorRetiredPrices']> }> = [
  {
    slug: 'best-ai-booking-widgets-2026',
    vendorRetiredPrices: [
      { lang: 'en', words: 'AI plans from €39 with 1,000 credits' },
      { lang: 'en', words: 'Sidekick €39 a month' },
      { lang: 'pl', words: 'Sidekick 39&nbsp;€, Employee 179&nbsp;€, Team 749&nbsp;€' },
      { lang: 'pl', words: 'Sidekick 39&nbsp;€ za miesiąc' },
    ],
  },
];

/** The spans of `vendorRetiredPrices` that belong to the built page `rel` (`blog/<slug>/index.html`, `pl/blog/<slug>/index.html`): its pair's or its summary entry's, in the language of the page; none for any other page. */
export function vendorRetiredPricesOf(rel: string): string[] {
  const m = /^(pl\/)?blog\/([^/]+)\/index\.html$/.exec(rel);
  if (!m) return [];
  const lang = m[1] ? 'pl' : 'en';
  const entries: ReadonlyArray<{ readonly slug: string; readonly vendorRetiredPrices?: ComparisonPair['vendorRetiredPrices'] }> = [...COMPARISON_PAIRS, ...SUMMARY_PAGE_VENDOR_RETIRED_PRICES];
  return entries.filter((e) => e.slug === m[2]).flatMap((e) => (e.vendorRetiredPrices ?? []).filter((q) => q.lang === lang).map((q) => q.words));
}

/** The pairs that exist in both languages under one slug: hreflang records and the switch of language lead to the twin. */
export const BOTH_PAIRS: readonly ComparisonPair[] = COMPARISON_PAIRS.filter((p) => p.hasEn && p.hasPl);
/** Pairs that exist in one language only (the Polish file without an English twin, and the other way round). */
export const POLISH_ONLY_PAIRS: readonly ComparisonPair[] = COMPARISON_PAIRS.filter((p) => p.hasPl && !p.hasEn);

/** The English and Polish article files the site must hold: the base plus the pairs of the language. */
export const EN_SLUGS_ALL: readonly string[] = [...BASE_EN_SLUGS, ...EN_PAIRS.map((p) => p.slug)];
export const EN_ARTICLE_COUNT = BASE_EN_ARTICLES + EN_PAIRS.length;
export const PL_ARTICLE_COUNT = BASE_PL_ARTICLES + PL_PAIRS.length;


/**
 * Every vendor name that any guard of the landing knows: the nine tools of the A11 comparison, the vendors of the older comparison, the vendors the fit rules of llms.txt point to.
 * A short or common word is a whole word (`anny`, `Drift`, `Fresha`, `Booksy`). Used where a pair's text is read: a pair names its own vendor and no other from this list.
 */
export const ANY_VENDOR = /Calendly|SimplyBook|Botpress|NoForm|Voiceflow|Cal\.com|Cal\.ai|Acuity|\bBooksy\b|\bDrift\b|\bFresha\b|Square Appointments|GlossGenius|Famulor|SiteSpeak|\banny\b|Jotform|Housecall|meetergo|Velaro/i;

/**
 * The vendor names a pair's text carries that are not the pair's own (lower-cased, each once). `all` is the list of names to look for (ANY_VENDOR). The pair's exact quoted vendor
 * lists are cut out first; the same names outside them stay. Empty = the text keeps the class «a pair names its own vendor and Typelessity, and no other vendor».
 */
export function foreignVendors(text: string, pair: ComparisonPair, all: RegExp = ANY_VENDOR): string[] {
  let rest = text;
  for (const quoted of pair.quotedVendorLists ?? []) rest = rest.split(quoted).join(' ');
  const own = new RegExp(pair.vendorPattern, 'i');
  const found = rest.match(new RegExp(all.source, 'gi')) ?? [];
  return [...new Set(found.map((name) => name.toLowerCase()))].filter((name) => !own.test(name));
}

/** The source of an .mdx as a reader sees plain words: no frontmatter, no link text or target, no code. For the guards that run before a build (the unit tier). */
export function plainOfMdx(source: string): string {
  return source
    .replace(/^---[\s\S]*?\n---\n/, ' ')
    .replace(/<a\b[\s\S]*?<\/a>/g, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/<code\b[\s\S]*?<\/code>/g, ' ')
    .replace(/`[^`]*`/g, ' ');
}
