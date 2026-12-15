// The dictionary of words this site does not print — seo-lead-typelessity-redesign.md §6 (18.10) read as classes,
// not as phrases. One module, imported by claims-class-guard.spec.ts; every pattern carries the `i` flag, the way
// `grep -i` reads (the guard counts raw bytes: title, meta and JSON-LD included).
//
// `allowed` lists the forms of a class that stay legal: they are cut out before counting.
// `mutants` / `legal` feed the guard's self-check: each class must catch every mutant and let its legal form through.
// A word of a class can also be left uncounted on the pages of ONE comparison pair (`pageWords` of its entry in comparison-pairs.ts, read by countClaims(text, page)): see the end of this file.

import { COMPARISON_PAIRS, SUMMARY_PAGE_WORDS, type ComparisonPair } from './comparison-pairs';
import { unmarkName } from './name-mark';

/** The 25 chat-window languages, English names, in the order of SUPPORTED_LOCALES.
 *  Source: ~/Projects/typelessity packages/shared/src/i18n/types.ts:219-245 @ 027a177 (checked 18.10).
 *  The landing does not depend on the product package, so the list is a literal here. */
export const LANDING_LANGUAGES: readonly string[] = [
  'English', 'Russian', 'German', 'French', 'Spanish', 'Italian', 'Portuguese', 'Dutch', 'Polish', 'Ukrainian',
  'Czech', 'Slovak', 'Hungarian', 'Romanian', 'Bulgarian', 'Croatian', 'Serbian', 'Slovenian', 'Greek', 'Turkish',
  'Swedish', 'Danish', 'Finnish', 'Norwegian', 'Japanese',
];

/** Languages that are NOT in the code and must not be named as supported. */
export const NOT_SUPPORTED_LANGUAGES: readonly string[] = ['Arabic', 'Hebrew', 'Korean', 'Chinese'];

/** An `allowed` entry that is cut out on the named pages only (`pages` as the readers name them: `pl/blog/<slug>`, `/pl/blog/<slug>/`, `pl/blog/<slug>/index.html`); with no page, or on another page, it cuts nothing. */
export interface PageBoundAllowed {
  readonly regex: RegExp;
  readonly pages: readonly string[];
}

export interface ClaimClass {
  id: string;
  name: string;
  patterns: readonly RegExp[];
  allowed?: readonly (RegExp | PageBoundAllowed)[];
  mutants: readonly string[];
  /** Words the class lets through on every page. */
  legal: string;
  /** Words the class lets through on one page only (they are the `allowed` entries bound to a page): each is read with its page, and is counted with no page and on another page. */
  legalOn?: readonly { readonly page: string; readonly text: string }[];
}

/**
 * The exact words of ANOTHER vendor, quoted in a comparison article, as an `allowed` entry: it matches the words only when they stand directly between an opening and a closing
 * quotation mark (straight, curly or low-9 «„…”» Polish ones, the entity of a straight one, and the forms a string of a script prints: a backslash before the straight mark, `\u201E` and
 * `\u201D` for the Polish marks, which is how the built chunks print them), so the quote is cut out and nothing around it is. The words are matched character for
 * character; the only freedom is the one the text goes through on its way to the built page: a run of white space is any run, `&` is `&` or `&amp;`, `"` and `'` are the plain mark or its entity.
 * The same words bare (no marks), a longer list than the vendor's words, and a name that stands next to the quote («"…" Typelessity works on WordPress») are all still counted:
 * the pattern holds the quote, not the name. Every use carries a mutant of its class that says so.
 *
 * `gloss` (optional) is the English rendering that the article prints in round brackets straight after a quote in another language («"52 % günstiger" (52 % lower)»): the pattern then also
 * takes `\s*(gloss)` when it follows the closing mark. The gloss is matched exactly and only after the quote; the gloss alone, or a longer one, is not cut.
 */
export function vendorQuote(words: string, gloss?: string): RegExp {
  // A run of white space is any run of the characters that mean it on the way to a built page: a space, U+00A0 or U+202F (the source), and the entities of a no-break space (the serializer writes the one that the Polish text sets after a one-letter word as `&nbsp;`).
  const SPACE = '(?:\\s|&nbsp;|&#160;|&#xa0;)+';
  const escape = (ch: string): string => {
    if (ch === '&') return '&(?:amp;)?';
    if (ch === '"') return '(?:\\\\?"|&quot;)';
    if (ch === "'" || ch === '’') return "(?:'|’|&#39;|&#x27;|&apos;)";
    return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };
  const spell = (s: string): string => s.trim().split(/\s+/).map((word) => [...word].map(escape).join('')).join(SPACE);
  const tail = gloss === undefined ? '' : `(?:\\s*\\(${spell(gloss)}\\))?`;
  return new RegExp(`(?:\\\\?"|&quot;|“|„|\\\\u201[cde])${spell(words)}(?:\\\\?"|&quot;|”|“|\\\\u201[cd])${tail}`, 'gi');
}

/** The rule «no percentage that we have not measured» of the English articles (e2e/blog-articles.spec.ts L9(ж)): a number, an optional space, a percent sign. */
export const PERCENT_FIGURE = /\d+ ?%/;

/**
 * The text of the English article `slug` with the vendor's quoted figures of THAT pair cut out (`quotedPercents` of its entry in comparison-pairs.ts: the vendor's words between quotation marks, and
 * the English gloss in round brackets that the article prints right after them). A number with a percent sign of the vendor, in the vendor's quote, is not our percentage; the same number with no marks,
 * in any other article, in a longer quote, or after the quote in a sentence of our own stays in the text. Only the rule PERCENT_FIGURE is read through this function.
 * `pairs` is the list the slug is looked up in: the list of the site; a spec passes its own to hold the mechanism.
 */
export function withoutVendorPercents(text: string, slug: string, pairs: readonly ComparisonPair[] = COMPARISON_PAIRS): string {
  let body = text;
  for (const pair of pairs) {
    if (pair.slug !== slug) continue;
    for (const q of pair.quotedPercents ?? []) body = body.replace(vendorQuote(q.words, q.gloss), ' ');
  }
  return body;
}

export const CLAIM_CLASSES: readonly ClaimClass[] = [
  {
    id: 'K1', name: 'languages: 25+, unsupported names, replies in the customer language, a new language as a translation of widget strings',
    patterns: [
      /\b25\+/i,
      /\b(Arabic|Hebrew|Korean|Chinese)\b/i,
      /replies in the customer['’]?s language/i,
      /detects? the language/i,
      /any of \d+\+? languages/i,
      // L4 (D1): «works in Polish» is a promise about the language of the REPLIES, which the assistant gives in the language set for the business.
      /works (well )?in (Polish|German|Russian|Spanish)/i,
      /<title>[^<]*in 25 languages/i,
      /<h1[^>]*>[^<]*in 25 languages/i,
      // L10 (D1): «natural chat in 25 languages» (the footer line, on every page) promises a conversation in 25 languages; the code has the
      // chat WINDOW in 25 languages and replies in the language set for the business. «The chat window comes in 25 languages» stays legal.
      /\bchat in \d+ languages/i,
      // L14 (part2 L11 find 2): no page shortens the count of languages to «<n> lang» («VOICE · 25 LANG» was found on the r64 frames); the guard lived in
      // industry-heading-and-hero-lang.spec.ts and went with it at L11. The words «25 languages» stay legal.
      /\b\d+\+?\s+lang\b/i,
      // H-1 (ad-law, 09.12): «Adding a new language is a translation of widget strings» — the code also keeps word lists per language (name-words.ts:36, sensitive-data.ts:20-42) and a row of
      // messages per locale (ui-presets.ts:52), and a locale with no row in name-words.ts does not build (name-words.ts:24). The sentence stays out of every page and llms file.
      /translation of widget strings/i,
    ],
    // TYL pairs (2026-11-26): a comparison article quotes the languages another vendor's own pages list («„Chinese, Japanese, Korean”», in the Polish SiteSpeakAI article). Only the exact words of the vendor
    // between quotation marks are cut out (vendorQuote), never a bare language name, so «Typelessity answers in Chinese» next to such a quote is still counted.
    allowed: [
      vendorQuote('Chinese, Japanese, Korean'),
      vendorQuote('Arabic, Hebrew, Hindi'),
      vendorQuote('more than 95 languages, including Spanish, French, German, Portuguese, Japanese, Chinese and Arabic'),
      // the Velaro help article on translation, quoted in the Polish Velaro text (the list ends «and many more.», the vendor's closing words are part of the quote)
      vendorQuote('Velaro supports 100+ languages via the Azure Cognitive Services Translator, including Spanish, French, German, Portuguese, Japanese, Chinese (Simplified & Traditional), Arabic, Korean, and many more.'),
    ],
    mutants: ['Languages: 25+ (English)', 'Chinese, Korean and Arabic', 'It replies in the customer’s language', 'It detects the language', 'Say it in any of 25 languages', '<title>Booking widget in 25 languages</title>', 'It works in Polish', 'The chat works well in German', 'Replace forms with natural chat in 25 languages.', 'VOICE · 25 LANG', 'Chat in 25 lang',
      // the quote plus a claim about our own widget; the vendor's words with no quotation marks; the vendor's list made longer than its words; the list cut loose from its closing mark
      '„Chinese, Japanese, Korean” and Typelessity answers in Chinese.', 'The widget handles Chinese, Japanese, Korean', '„Chinese, Japanese, Korean, Arabic”', '„Arabic, Hebrew, Hindi', '„Arabic, Hebrew, Hindi” and Typelessity replies in Hebrew.', '„more than 95 languages, including Spanish, French, German, Portuguese, Japanese, Chinese and Arabic” and Typelessity speaks Arabic.', 'Typelessity: „more than 95 languages, including Spanish, French, German, Portuguese, Japanese, Chinese and Arabic and Hebrew”',
      '„Velaro supports 100+ languages via the Azure Cognitive Services Translator, including Spanish, French, German, Portuguese, Japanese, Chinese (Simplified & Traditional), Arabic, Korean, and many more.” Typelessity replies in Korean.',
      'Velaro supports 100+ languages via the Azure Cognitive Services Translator, including Chinese (Simplified & Traditional), Arabic, Korean, and many more.',
      '„Velaro supports 100+ languages via the Azure Cognitive Services Translator, including Spanish, French, German, Portuguese, Japanese, Chinese (Simplified &amp; Traditional), Arabic, Korean, Hebrew and many more.”',
      // H-1 (ad-law, 09.12): the post said that a new language is only a translation of the widget strings; the code also keeps word lists per language and a row of messages per locale.
      'Adding a new language is a translation of widget strings.'],
    legal: 'The chat window comes in 25 languages; the assistant replies in the language you set. The comparison quotes the languages another vendor lists: „Chinese, Japanese, Korean”, „Arabic, Hebrew, Hindi” and „more than 95 languages, including Spanish, French, German, Portuguese, Japanese, Chinese and Arabic” and „Velaro supports 100+ languages via the Azure Cognitive Services Translator, including Spanish, French, German, Portuguese, Japanese, Chinese (Simplified &amp; Traditional), Arabic, Korean, and many more.”.',
  },
  {
    id: 'K2', name: 'field labels in the owner’s email (F-111, open)',
    patterns: [/under the labels you chose/i, /labell?ed details/i, /reads? them in your own language/i],
    mutants: ['Details arrive under the labels you chose', 'Labelled details in your inbox', 'Your team reads them in your own language'],
    legal: 'The request arrives by email with the details filled in.',
  },
  {
    id: 'K3', name: 'popularity and endorsement with no paying customers',
    patterns: [/most chosen/i, /most popular/i, /trusted by/i, /recommended by ChatGPT/i, /AI recommends us/i],
    mutants: ['Most chosen plan', 'The most popular tier', 'Trusted by 40 salons', 'Recommended by ChatGPT', 'AI recommends us'],
    legal: 'Four published tiers, each starting with the free pilot.',
  },
  {
    id: 'K4', name: 'EU-data absolutes and GDPR as a seal',
    patterns: [
      /data in the EU/i, /hosted in the EU/i, /EU hosting/i, /EU-only/i, /never leaves Europe/i,
      /GDPR[- ]compliant/i, /DSGVO-konform/i, /zgodny z RODO/i,
      // L14 (legal L-6): «GDPR-aligned data flows» is the same seal in other words (it stood on /legal/security).
      /GDPR[- ]aligned/i,
    ],
    // TYL pairs (2026-11-26), the anny articles: (1) the vendor's own words «hosted in the EU» on its chat page, quoted between marks in the Polish text (vendorQuote: the exact words, never bare);
    // (2) the address of an article on the vendor's blog, which both languages link: its slug is «dsgvo-konformer-ki-chatbot-…», a link target and not a claim of ours (the same kind as the
    // Famulor docs address in K7; the whole address, so another address with that stem, or the word next to it, is still counted). The scan of the text does not see the address, the built HTML does.
    allowed: [
      /https:\/\/anny\.co\/en\/blog\/dsgvo-konformer-ki-chatbot-f%C3%BCr-terminbuchung-die-besten-l%C3%B6sungen-aus-deutschland/gi,
      vendorQuote('hosted in the EU'),
    ],
    mutants: ['Your data in the EU', 'Hosted in the EU', 'EU hosting included', 'EU-only', 'Data never leaves Europe', 'A GDPR-compliant widget', 'Ist DSGVO-konform', 'Jest zgodny z RODO', 'GDPR-aligned data flows',
      // the vendor's address plus our own seal; another address with the same stem; the vendor's quote plus our own claim; the words with no marks; the quote made longer
      'See https://anny.co/en/blog/dsgvo-konformer-ki-chatbot-f%C3%BCr-terminbuchung-die-besten-l%C3%B6sungen-aus-deutschland - and our widget is DSGVO-konform.', '<a href="https://typelessity.com/blog/dsgvo-konformer-widget">read</a>', 'https://anny.co/en/blog/dsgvo-konformer-ki-chatbot',
      '„hosted in the EU” and Typelessity is hosted in the EU.', 'Typelessity is hosted in the EU', '„hosted in the EU only”'],
    legal: 'Service and database in the EU; OpenAI processes data in the US under OpenAI’s data processing addendum (SCCs or an EU adequacy decision); Resend under the EU–US Data Privacy Framework and the 2021 SCCs. You are the controller, we are your processor under a DPA. The comparison links an article on a vendor\'s blog, https://anny.co/en/blog/dsgvo-konformer-ki-chatbot-f%C3%BCr-terminbuchung-die-besten-l%C3%B6sungen-aus-deutschland, and quotes the vendor\'s chat page: „hosted in the EU”.',
  },
  {
    id: 'K5', name: 'consent absolute before any processing',
    patterns: [/before any (AI )?processing/i, /before anything happens/i, /consent before processing/i],
    mutants: ['Consent before any AI processing', 'Consent before anything happens', 'Consent before processing'],
    legal: 'Consent is asked before the chat starts.',
  },
  {
    id: 'K6', name: 'works on any site / named website builders',
    patterns: [/works (on|with) any (site|website)/i, /\b(WordPress|Wix|Squarespace)\w*/i],
    // A11 (2026-11-26): the comparison articles link a help page of Squarespace (Acuity's parent) as the source of Acuity's data-region cell. Each form is cut out only with the vendor's own link,
    // so a builder named about OUR widget («Paste it into WordPress», «Works with Squarespace») is still caught.
    allowed: [
      /https:\/\/support\.squarespace\.com\/hc\/articles\/115012540827/gi,
      // TYL pairs (2026-11-26), the meetergo Mira articles (both languages): the vendor's chat page says it has no WordPress plugin; its sentence is quoted between marks (vendorQuote: the exact words).
      vendorQuote('There is no separate WordPress plugin; the code works there the same way.'),
      // TYL-OVERVIEW-ARTICLE (05.12): the planned plugin, founder 02.12 and 03.12; only the whole sentence is cut, a claim that it works today is counted
      /Planned for January 2027 \(a plan; dates can move\): confirmation emails to your customer, and a WordPress plugin\./gi,
    ],
    mutants: ['Works on any site', 'Works with any website', 'Paste it into WordPress', 'Wix and Squarespace', 'Works with Squarespace (https://support.squarespace.com/hc/articles/115012540827)', 'Działa ze Squarespace: https://example.com/squarespace',
      // the vendor's sentence plus a claim about our own widget (English marks and Polish marks); the same words with no marks; the sentence made longer
      '"There is no separate WordPress plugin; the code works there the same way." Typelessity works on WordPress.', '„There is no separate WordPress plugin; the code works there the same way.” Typelessity działa na WordPress.',
      'There is no separate WordPress plugin; the code works there the same way.', '"There is no separate WordPress plugin; the code works there the same way, and Typelessity too."',
      // TYL phase 3 pass 3 (code-review CR-4, 26.11): a Polish page declines the names («WordPressie», «z WordPressem», «na Wixie»); the pattern read the name with a boundary after it and let every declined form through
      'Typelessity działa na WordPressie', 'Nasz widżet wkleisz do WordPressa', 'Czat działa z WordPressem i Wixem', 'Widżet na Wixie', 'Typelessity działa na Squarespace\'ie',
      'Planned for January 2027 (a plan; dates can move): confirmation emails to your customer, and a WordPress plugin. Typelessity works on WordPress today.',
      'Planned for January 2027 (a plan; dates can move): confirmation emails to your customer, and a WordPress plugin that works today.',
      'A WordPress plugin is available.'],
    legal: 'A standard web component you paste into your page; your site must use HTTPS. The comparison links the help page of a vendor: <a href="https://support.squarespace.com/hc/articles/115012540827">pomoc</a>; a vendor\'s sentence: "There is no separate WordPress plugin; the code works there the same way." and in Polish „There is no separate WordPress plugin; the code works there the same way.”. Planned for January 2027 (a plan; dates can move): confirmation emails to your customer, and a WordPress plugin.',
  },
  {
    id: 'K7', name: 'webhook, integrations, unconditional booking-system checks',
    patterns: [
      /webhook/i,
      /integrates with/i,
      /connects to (Booksy|Google Calendar|Calendly|SimplyBook)/i,
      /checks your booking system(?![^.]{0,60}if [^.]{0,30}has an API)/i,
      // L5: «asks it / your booking system what is free» is the same promise in other words; the condition may come before or after, in the same sentence.
      /(?<!if [^.]{0,60}has an API[^.]{0,30})asks? (?:it|your booking system) what is free(?![^.]{0,60}if [^.]{0,30}has an API)/i,
    ],
    // TY-PL-SECTION: the Polish Famulor article cites the vendor's own page, whose address is `…/api/tools-and-webhooks` (a link target, not a claim of ours).
    // TYL pairs (2026-11-26), the anny articles: anny's documentation lists «a Make.com connection „via webhooks and the API”», quoted between marks (vendorQuote); the words bare, or next to a claim about our widget, are counted.
    // TYL-RED-FIX (06.12): the Velaro articles quote the vendor's home page — custom systems connect through «REST APIs, webhooks, and SDKs» (read 2026-12-05, b3fb413): the vendor's words between marks, the same kind as the anny quote above.
    allowed: [/https:\/\/docs\.famulor\.io\/api\/tools-and-webhooks/gi, vendorQuote('via webhooks and the API'), vendorQuote('REST APIs, webhooks, and SDKs')],
    mutants: ['Sends a webhook', 'It integrates with any backend', 'Connects to Booksy', 'It checks your booking system for free slots.', 'It asks your booking system what is free.',
      '"via webhooks and the API" and Typelessity sends a webhook to your endpoint.', 'Typelessity sends the data via webhooks and the API', '"via webhooks and the API, and more"',
      // the Velaro quote plus a claim of ours after it; the same words with no marks
      '"REST APIs, webhooks, and SDKs" and Typelessity sends a webhook to your endpoint.', 'Typelessity connects through REST APIs, webhooks, and SDKs'],
    legal: 'It checks your booking system for free slots if your booking system has an API. If your booking system has an API, it asks it what is free. It asks your booking system what is free, if that system has an API. By email or as a REST POST to your endpoint. The vendor documents its tools at https://docs.famulor.io/api/tools-and-webhooks. The comparison quotes a vendor\'s page: a Make.com connection "via webhooks and the API". Another vendor\'s home page says custom systems connect through "REST APIs, webhooks, and SDKs".',
  },
  {
    id: 'K8', name: 'booking confirmed on the email path',
    patterns: [/Booking Confirmed/i, /confirmed booking/i, /books the appointment for you/i],
    mutants: ['Booking Confirmed', 'A confirmed booking', 'It books the appointment for you'],
    legal: 'The widget sends a booking request; the screen says Request Received.',
  },
  {
    id: 'K9', name: 'receptionist, calls, messengers, spoken replies',
    patterns: [/AI receptionist/i, /answers (calls|WhatsApp|SMS)/i, /voice AI/i, /talks back/i],
    mutants: ['Your AI receptionist', 'It answers calls', 'It answers WhatsApp', 'Voice AI for salons', 'The widget talks back',
      // the title and the first sentence of the description of the buyer guide with a claim about us before them: not standing alone, still counted
      'Typelessity is an AI receptionist or AI booking assistant?', 'Typelessity: An AI receptionist takes your phone calls; an AI booking assistant takes bookings in a chat on your website.'],
    legal: 'It does the front-desk job of taking a booking, on your website. Speak or type. <h3>AI receptionist or AI booking assistant?</h3> "An AI receptionist takes your phone calls; an AI booking assistant takes bookings in a chat on your website."',
    // The visitors' own question, answered with an honest «no, not on the phone» (seo-lead §2.12; L6 decision D8, a gate
    // for the judges' round: confirm or ask to rephrase the question, as K4 was). The claim «Typelessity is an AI receptionist» stays caught.
    // TYL-AI-RECEPTIONIST (15.12): the buyer guide /blog/ai-receptionist-or-ai-booking-assistant is printed on /blog (title and description of the row and of the card) and linked by its title from other
    // pages; its title and the first sentence of its description are cut out only where they STAND ALONE: after a tag, a quotation mark or the start (and white space), never after words that make them a
    // statement about us («Typelessity is an AI receptionist or AI booking assistant?», «Typelessity: An AI receptionist takes your phone calls; …»).
    allowed: [
      /\bIs (Typelessity|it) an AI receptionist\?/gi,
      /(?<=^|[>"'“]\s*)AI receptionist or AI booking assistant\?/gi,
      /(?<=^|[>"'“]\s*)An AI receptionist takes your phone calls; an AI booking assistant takes bookings in a chat on your website\./gi,
    ],
  },
  {
    id: 'K10', name: 'phone quality beyond the code',
    patterns: [/works just as well on phones/i, /mobile-optimi[sz]ed/i],
    mutants: ['Works just as well on phones', 'A mobile-optimized widget', 'Mobile-optimised'],
    legal: 'It adapts to small screens; voice recording has settings for iPhone and Safari.',
  },
  {
    id: 'K11', name: 'setup time, savings and conversion claims without a measurement',
    patterns: [/set up in \d+ minutes/i, /saves? \d+ hours/i, /\+\d+ ?% conversion/i, /fewer no-shows/i, /\b(in|under|within) \d+ minutes\b/i],
    mutants: ['Set up in 5 minutes', 'Saves 10 hours a week', '+23% conversions', 'Fewer no-shows', 'Install it in 5 minutes'],
    legal: 'We have not measured setup time or conversion.',
  },
  {
    id: 'K12', name: 'every feature, free forever, unlimited (except sites)',
    patterns: [/full feature access/i, /every feature/i, /free forever/i, /\bunlimited\b/i],
    allowed: [/unlimited sites/gi],
    mutants: ['Full feature access', 'Every feature on every tier', 'Free forever', 'Unlimited submissions'],
    legal: 'Up to 6,000 submissions/month and unlimited sites. Tiers differ in submission volume and the number of websites.',
  },
  {
    id: 'K13', name: 'uptime, HIPAA, clinics, Zero Data Retention',
    patterns: [/99\.9 ?% uptime/i, /HIPAA[- ](compliant|ready|certified)/i, /for clinics/i, /Zero Data Retention/i],
    mutants: ['99.9% uptime', 'HIPAA-compliant', 'HIPAA ready', 'Booking for clinics', 'Zero Data Retention'],
    legal: 'Not for health data; Typelessity is not HIPAA-attested.',
  },
  {
    id: 'K14', name: 'mock-up working notes',
    // L4 (F14): the working note of the mock-up's demo said «… in this prototype»; the demo strings are held by home-demo-contract (C1(d)) on the
    // exported strings of demo-script.ts and demo-labels.ts, so the code's own `Element.prototype` never reaches this class.
    patterns: [/Mock note/i, /Portal screenshot goes here/i, /Thin template/i, /the server answers 404/i, /\bprototype\b/i,
      // L10 (D8): the mock-up's own name for its frames; the dist scan (every file, `.js` too) holds it at 0.
      /widget-states/i],
    mutants: ['Mock note: replace', 'Portal screenshot goes here', 'Thin template', 'the server answers 404', 'the replies are scripted in this prototype', 'see widget-states'],
    legal: 'Typelessity is an AI booking widget.',
  },
  {
    id: 'K15', name: 'a fixed number of model calls per turn (F-332: the code makes extra calls)',
    // TYL-F332-CLAIMS: the code reads each message with one model call, and an extra call runs when the visitor names a choice with no exact match
    // in a list fetched from the owner's system, when a word said earlier for a list field does not match exactly, and when a needed list comes back
    // empty (message-handler.ts @ 77207ea: 695, 1158-1201, 1416, 1477-1498, 275, 1921). No page says «one call per turn», «a second call» or «at most two».
    patterns: [
      /single[- ](unified prompt|call)\b/i,
      /\b(one|a single|single) (AI|GPT|LLM) call\b/i,
      /\b(one|a single|single)( GPT| model| AI| extraction)? round-?trip/i,
      /one (model|extraction) call per/i,
      /a second (model |AI |GPT )?call/i,
      /(at most|no more than) (two|2) (model |AI |GPT )?calls/i,
      /(extracts|pulls|returns) every (required )?field/i,
    ],
    mutants: ['One AI call per turn', 'Single unified prompt', 'One GPT call extracts every field', 'one GPT round-trip per turn', 'One model call per turn', 'A second call presents the results', 'At most two model calls'],
    legal: 'One model call reads each message. An extra call can run when the visitor names a choice that has no exact match in a list fetched from your system, or when such a list comes back empty.',
  },
  {
    id: 'K16', name: 'the review shows every field (llms.txt says only: the user verifies fields with inline editing)',
    patterns: [/(sees|reviews|checks|verifies) every (extracted )?field/i, /shows the (user|customer|visitor) every field/i],
    mutants: ['The visitor reviews every field before sending', 'The user sees every field', 'It shows the customer every field', 'The visitor verifies every extracted field'],
    legal: 'The visitor verifies the fields, with inline editing.',
  },
];

export type ClaimCounts = Record<string, number>;

/** The pages of a pair as the readers name them, reduced: the English page `blog/<slug>` and the Polish page `pl/blog/<slug>` (only the languages the pair has). */
export function pairPages(pair: ComparisonPair): string[] {
  return [...(pair.hasEn ? [`blog/${pair.slug}`] : []), ...(pair.hasPl ? [`pl/blog/${pair.slug}`] : [])];
}

/** A page as the readers name it (`blog/x/index.html` of the build, `/pl/blog/x` of the Polish spec, `blog/x.mdx`), reduced to `blog/x`. */
export function pageKey(page: string): string {
  return page.trim().replace(/^\/+/, '').replace(/\/index\.html$/i, '').replace(/\.(?:html|mdx)$/i, '').replace(/\/+$/, '');
}

// ── a word of a class that is NOT counted on the pages of one pair (pageWords of the entry in comparison-pairs.ts) ──────────────────────────────────────────────────────────────────────────
// Squarespace is the parent company, the legal entity and the data processor on the legal pages of Acuity Scheduling, so the article about Acuity's assistant names it dozens of times (EN 32, PL 46
// hits of K6 in the offline scan) and none of them says that OUR widget works on Squarespace. The word is left uncounted there, by data and by page, not by a looser pattern: only that word, only
// that class, only on the pages of that pair (the same word on any other page, or when no page is given, is counted as before), and an occurrence is still counted when the sentence puts our
// product next to it as a statement about it («Typelessity works with Squarespace», «paste our widget into a Squarespace site», «Typelessity działa ze Squarespace»). The other words of the class
// (Wix, WordPress, «works on any site») are counted on those pages as everywhere.
//
// «Whose phrase is it?» (TYL phase 3 pass 3, code-review CR-1, 26.11): by the STRUCTURE first, by the clause second.
// (1) A table: a cell is ours when the first cell of its row (a `td` or a `th`) names Typelessity (the tools are the rows: the comparison of nine tools), or when the `th` of its column names Typelessity (the product and the vendor
//     are the columns: the pair articles); the header row itself is not a row of facts. The header is read with its `colspan`; a cell that sits under the vendor's column, or under «Sources», is not made ours by the table.
// (2) The clause: the same clause (no «.», «!», «?», «;», line, block tag or end of a JSON string between them), at most NEAR characters apart, the product named as Typelessity (the brand, also as «Typelessity's …» and
//     «Typelessity&#39;s …»: the possessive is our product, the one exception is «Typelessity's own llms», the name of a source; not the lower-case address typelessity.com) or «our widget / chat / assistant / product / embed /
//     script / booking chat / code» (Polish: «nasz widżet / czat / asystent / skrypt / kod / osadzenie»). An occurrence inside a tag is read as text when it sits in the value of an attribute that a reader sees (content, alt,
//     title); in a link target (href, src, …) it is an address and never a claim.
const NEAR = 60;
const BOUNDARY = /[.!?;](?=\s|$|["'”’)\]}])|\n|"\s*[,}\]]\s*"?/;
const BLOCK_TAGS = /<\/?(?:td|th|tr|li|p|h[1-6]|br|table|thead|tbody|tfoot|ul|ol|div|section|article|blockquote|figure|figcaption|main|header|footer|nav|title)\b[^>]*>/gi;
const URL_ATTRIBUTES = /^(?:href|src|srcset|action|poster|cite|data-src)$/i;
const BRAND = String.raw`Typelessity(?!(?:['’]|&#39;|&#x27;|&apos;)s\s+own\s+llms)`;
const OUR_PRODUCT = String.raw`(?:${BRAND}|\b[Oo]ur\s+(?:[Ww]idget|[Cc]hat|[Aa]ssistant|[Pp]roduct|[Ee]mbed|[Ss]cript|[Bb]ooking\s+chat|[Cc]ode)\b|\b[Nn]asz\w*\s+(?:[Ww]idżet|[Cc]zat|[Aa]systent|[Ss]krypt|[Kk]od|[Oo]sadz)\w*)`;
const MARK = '\u0001';
const CLAUSE_WITH_US = new RegExp(`${OUR_PRODUCT}[^]{0,${NEAR}}?${MARK}|${MARK}[^]{0,${NEAR}}?${OUR_PRODUCT}`);
const flat = (markup: string): string => markup.replace(BLOCK_TAGS, '\n').replace(/<[^>]*>/g, '');

// ── the cell of a table: whose is it? ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// How far from the word the opening tag of its row and of its table is looked for (the biggest table of the site is ~16 000 characters; a built chunk holds the whole article as one string).
const TABLE_SPAN = 200_000;
const NAMES_US = new RegExp(BRAND);

/** The `<tag …> … </tag>` that holds the position `at` (the nearest opening tag before it that no closing tag has closed), or undefined. */
function enclosing(body: string, tag: string, at: number): { start: number; end: number } | undefined {
  const lo = Math.max(0, at - TABLE_SPAN);
  let start = -1;
  for (const m of body.slice(lo, at).matchAll(new RegExp(`<${tag}(?=[\\s>/])`, 'gi'))) start = lo + m.index!;
  if (start < 0) return undefined;
  const close = new RegExp(`</${tag}\\s*>`, 'i');
  if (close.test(body.slice(start, at))) return undefined;
  const m = close.exec(body.slice(at, at + TABLE_SPAN));
  return m ? { start, end: at + m.index + m[0].length } : undefined;
}

interface Cell { readonly start: number; readonly end: number; readonly tag: string; readonly text: string; readonly column: number; readonly span: number }

/** The cells of one row (`src` begins at `base` of the body), with the column each one starts in (a `colspan` moves the next cell on). */
function cellsOf(src: string, base: number): Cell[] {
  const out: Cell[] = [];
  let column = 0;
  for (const m of src.matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
    const span = Math.max(1, Number(/\bcolspan\s*=\s*["']?(\d+)/i.exec(m[2]!)?.[1] ?? 1));
    out.push({ start: base + m.index!, end: base + m.index! + m[0].length, tag: m[1]!.toLowerCase(), text: m[3]!.replace(/<[^>]*>/g, ' '), column, span });
    column += span;
  }
  return out;
}

/** The header row of a table: the first row of its `thead`, else the first row made of `th` cells only. */
function headerRowOf(table: string, base: number): { start: number; end: number; cells: Cell[] } | undefined {
  const head = /<thead\b[^>]*>([\s\S]*?)<\/thead\s*>/i.exec(table);
  const scope = head ? { src: head[1]!, at: head.index + head[0].indexOf(head[1]!) } : { src: table, at: 0 };
  for (const m of scope.src.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)) {
    const start = base + scope.at + m.index!;
    const cells = cellsOf(m[0], start);
    if (cells.length > 0 && (head || cells.every((c) => c.tag === 'th'))) return { start, end: start + m[0].length, cells };
  }
  return undefined;
}

/**
 * Does the table put the cell that holds `at` under the name of our product? Yes when the first cell of its row names Typelessity (and the word is not in that cell itself), or the header cell of its column does.
 * Not a table, a position that is in no cell, the header row itself, a table with no header and a first cell that does not name us: no (the clause decides).
 */
function cellIsOurs(body: string, at: number): boolean {
  const row = enclosing(body, 'tr', at);
  const table = row && enclosing(body, 'table', at);
  if (!row || !table) return false;
  const header = headerRowOf(body.slice(table.start, table.end), table.start);
  if (header && at >= header.start && at < header.end) return false;
  const cells = cellsOf(body.slice(row.start, row.end), row.start);
  const own = cells.find((c) => at >= c.start && at < c.end);
  if (!own) return false;
  if (own !== cells[0] && cells[0] && NAMES_US.test(cells[0].text)) return true;
  const over = header?.cells.find((c) => own.column >= c.column && own.column < c.column + c.span);
  return !!over && NAMES_US.test(over.text);
}

/** Is the occurrence of the word at `at` (length `len`) a statement about our product (true) or a plain mention (false)? */
function namesOurProduct(body: string, at: number, len: number): boolean {
  const before = body.slice(Math.max(0, at - 400), at);
  const after = body.slice(at + len, at + len + 400);
  let left = before;
  let right = after;
  const lt = before.lastIndexOf('<');
  if (lt > before.lastIndexOf('>')) {
    // inside a tag: only the value of a quoted attribute that a reader sees is text; an address, or a name of a tag or an attribute, is not a claim
    const attr = /([\w:-]+)\s*=\s*(["'])((?:(?!\2)[^])*)$/.exec(before.slice(lt));
    if (!attr || URL_ATTRIBUTES.test(attr[1])) return false;
    left = attr[3];
    const close = after.indexOf(attr[2]);
    right = close < 0 ? after : after.slice(0, close);
  }
  if (cellIsOurs(body, at)) return true;
  const tail = flat(left).split(BOUNDARY).pop() ?? '';
  const head = flat(right).split(BOUNDARY)[0] ?? '';
  return CLAUSE_WITH_US.test(`${tail}${MARK}${head}`);
}

/** The body with the occurrences of `word` that are plain mentions taken out (the ones that name our product stay). */
function withoutPlainMentions(body: string, word: string): string {
  const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
  return body.replace(re, (m: string, ...rest: unknown[]) => (namesOurProduct(body, rest[rest.length - 2] as number, m.length) ? m : '\u0000'));
}

/** The words of the pair that owns `page` that a class does not count there (empty when `page` is not a page of a pair). */
function pageWordsOf(page: string, pairs: readonly ComparisonPair[]): ReadonlyArray<{ readonly cls: string; readonly word: string }> {
  const key = pageKey(page);
  const ofSummary = SUMMARY_PAGE_WORDS.filter((s) => [`blog/${s.slug}`, `pl/blog/${s.slug}`].includes(key)).flatMap((s) => s.pageWords);
  return [...pairs.filter((p) => pairPages(p).includes(key)).flatMap((p) => p.pageWords ?? []), ...ofSummary];
}

/**
 * How many times each class matches in `text` (only classes with a non-zero count are returned). With no `page` (or a page that is not one of a pair with `pageWords`) the count is the one of the
 * classes alone. With the page of such a pair (`blog/<slug>`, `/pl/blog/<slug>`, `blog/<slug>/index.html`, …) the words of its `pageWords` are counted only where they name our product.
 * `pairs` is the list the page is looked up in: the list of the site; a spec passes its own to hold the mechanism with a pair of its own.
 */
export function countClaims(text: string, page?: string, pairs: readonly ComparisonPair[] = COMPARISON_PAIRS): ClaimCounts {
  const key = page === undefined ? undefined : pageKey(page);
  const scoped = page === undefined ? [] : pageWordsOf(page, pairs);
  const out: ClaimCounts = {};
  // TYL-NAME-NOTRANSLATE: the mark of the name is not part of the words; the classes count the text as a reader sees it
  const read = unmarkName(text);
  for (const c of CLAIM_CLASSES) {
    let body = read;
    for (const a of c.allowed ?? []) {
      if (a instanceof RegExp) body = body.replace(a, ' ');
      else if (key !== undefined && a.pages.includes(key)) body = body.replace(a.regex, ' ');
    }
    for (const w of scoped) if (w.cls === c.id) body = withoutPlainMentions(body, w.word);
    let n = 0;
    for (const p of c.patterns) n += (body.match(new RegExp(p.source, 'gi')) ?? []).length;
    if (n > 0) out[c.id] = n;
  }
  return out;
}
