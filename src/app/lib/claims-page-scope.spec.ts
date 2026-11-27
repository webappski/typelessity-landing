import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import matter from 'gray-matter';
import { marked } from 'marked';
import { CLAIM_CLASSES, countClaims, pageKey, pairPages } from '../../../e2e/claims-dictionary';
import { COMPARISON_PAIRS, SUMMARY_PAGE_WORDS, type ComparisonPair } from '../../../e2e/comparison-pairs';

// A word of a dictionary class can be left uncounted on the pages of ONE comparison pair (`pageWords` of its entry, e2e/claims-dictionary.ts countClaims(text, page)): Squarespace on the pages of
// Acuity Scheduling, where it is the parent company and the legal entity. The mechanism is held here, in the commit tier (`npm test`), with a pair of its own (the class guard of e2e/ reads dist/),
// and with the real entries of the list once a pair carries one.

const WHY = "Acuity's parent company, the legal entity and the data processor on the legal pages the article cites";
const FIXTURE: readonly ComparisonPair[] = [
  { slug: 'typelessity-vs-fixture', vendor: 'Fixture', vendorPattern: 'fixture', hasEn: true, hasPl: true, pageWords: [{ cls: 'K6', word: 'Squarespace', why: WHY }] },
  { slug: 'typelessity-vs-other', vendor: 'Other', vendorPattern: 'other', hasEn: true, hasPl: true },
];
const EN_PAGE = 'blog/typelessity-vs-fixture';
const PL_PAGE = 'pl/blog/typelessity-vs-fixture';
const k6 = (text: string, page?: string): number => countClaims(text, page, FIXTURE)['K6'] ?? 0;

// sentences that name Squarespace as a company: they must pass on the pages of the pair, in the forms a page is read in (text, HTML, JSON-LD, a meta attribute, a link address)
const COMPANY: ReadonlyArray<readonly [string, string]> = [
  ['the parent company', 'Squarespace is the parent company of Acuity and the legal entity behind its terms.'],
  ['a possessive', "Acuity Scheduling is an appointment-booking platform, and its legal pages are Squarespace's: Squarespace's privacy policy names www.acuityscheduling.com as one of its sites."],
  ['the method line of the English text, which names Typelessity in the same sentence', "This comparison rests on Acuity's and Squarespace's public pages, read on 2026-11-25, and on Typelessity's own llms.txt."],
  ['the same line with the apostrophe as an entity (marked prints it so)', 'This comparison rests on Acuity&#39;s and Squarespace&#39;s public pages, read on 2026-11-25, and on Typelessity&#39;s own llms.txt.'],
  ['the Polish method line', 'Kolumna Typelessity to nasz własny opis, a kolumny o Acuity opierają się na publicznych stronach Acuity i Squarespace z datą odczytu 25.11.2026: przeczytaliśmy trzynaście stron po angielsku.'],
  ['a table cell that holds both names in its links', '<td><a href="https://www.squarespace.com/dpa">DPA Squarespace</a>; <a href="https://help.acuityscheduling.com/x">pomoc Acuity</a>; <a href="https://webappski.com/en/legal/dpa-typelessity">DPA Typelessity</a></td>'],
  ['two cells next to each other', '<tr><td>Data processor: Squarespace</td><td>Typelessity: Webappski</td></tr>'],
  ['a link address and a link text', '<a href="https://support.squarespace.com/hc/articles/16282290976013-Using-Squarespace-AI">Squarespace AI</a> and <a href="https://www.squarespace.com/privacy">privacy policy</a>'],
  ['a meta description of the page', '<meta name="description" content="Acuity Booking Assistant i Typelessity: język odpowiedzi, plan i cena w USD, dane i RODO. Strony Acuity i Squarespace z 25.11.2026.">'],
  ['the JSON-LD description of the page', '"description":"Acuity Booking Assistant i Typelessity: język odpowiedzi, plan i cena w USD, dane i RODO. Strony Acuity i Squarespace z 25.11.2026.","datePublished":"2026-11-26","publisher":{"@type":"Organization","name":"Typelessity"}'],
  ['a list item', '<li>czy asystent pojawia się na stronie firmy, we wbudowanym planiście lub bloku Squarespace;</li>'],
  ['the processor, in Polish', 'Squarespace ma własny aneks o przetwarzaniu danych; lista podprocesorów jest dostępna na prośbę.'],
];
// claims about our own widget and a website builder: red on the pages of the pair, in every form
const CLAIMS: ReadonlyArray<readonly [string, string]> = [
  ['works with', 'Typelessity works with Squarespace.'],
  ['paste into', 'You can paste our widget into a Squarespace site.'],
  ['capital Our', 'Our widget runs on Squarespace.'],
  ['Polish', 'Typelessity działa ze Squarespace.'],
  ['Polish, the widget', 'Wklej nasz widżet na stronę zbudowaną na Squarespace.'],
  ['in a list of other tools', 'Typelessity works with Acuity, Calendly and Squarespace.'],
  ['the claim after a plain mention in the same text', 'Squarespace is the parent company of Acuity. Typelessity works with Squarespace.'],
  ['a link text', 'Typelessity works with <a href="https://www.squarespace.com/">Squarespace</a>.'],
  ['a list item', '<li>Typelessity integrates with Squarespace.</li>'],
  ['a meta attribute', '<meta name="description" content="Typelessity works with Squarespace">'],
  ['an alt attribute', '<img src="/x.png" alt="Typelessity on Squarespace">'],
  ['the JSON-LD description', '"description":"Typelessity works with Squarespace","datePublished":"2026-11-26"'],
  ['the word first', 'Squarespace sites work with Typelessity.'],
];
// the other words of the class, on the same pages
const OTHER_WORDS: ReadonlyArray<readonly [string, string]> = [
  ['Wix', 'Squarespace is the parent company of Acuity. Typelessity works with Wix.'],
  ['Wix alone', 'The data processor is Squarespace and the builder is Wix.'],
  ['WordPress', 'Acuity is owned by Squarespace; paste it into WordPress.'],
  ['any site', 'Squarespace is the legal entity. Works on any site.'],
  ['any website, Polish page', 'Squarespace ma aneks. Działa na każdej stronie, works with any website.'],
];

test('the pages of a pair with pageWords: Squarespace as a company is not counted, in text, HTML, JSON-LD, a meta attribute and a link address', () => {
  for (const page of [EN_PAGE, PL_PAGE, `/${EN_PAGE}`, `${EN_PAGE}/index.html`, `/${PL_PAGE}/`, `${PL_PAGE}/index.html`]) {
    for (const [what, text] of COMPANY) assert.equal(k6(text, page), 0, `${page}: «${what}» is counted: ${text}`);
  }
});

test('the same sentences on another page, on a page of a pair with no pageWords, on the hub, and with no page, are counted (the mechanism is not a looser class)', () => {
  const others = ['blog/typelessity-vs-other', 'pl/blog/typelessity-vs-other', 'pl', '/pl', 'blog', 'index.html', 'blog/typelessity-vs-fixture-2', 'pl/typelessity-vs-fixture', 'blog/best-ai-booking-widgets-2026'];
  for (const [what, text] of COMPANY) {
    assert.ok(k6(text) > 0, `with no page, «${what}» is not counted`);
    assert.ok(k6(text, undefined) > 0, `with page undefined, «${what}» is not counted`);
    for (const page of others) assert.ok(k6(text, page) > 0, `${page}: «${what}» is not counted`);
  }
  // the default list is the list of the site: a page that is a page of no real pair is counted
  assert.ok((countClaims('Squarespace is the parent company of Acuity.', EN_PAGE)['K6'] ?? 0) > 0, 'a slug of the fixture is a page of no real pair');
});

test('a statement about our product and a builder is counted on the pages of the pair: our product named next to the word, in English and in Polish, in text, HTML, a meta attribute and JSON-LD', () => {
  for (const page of [EN_PAGE, PL_PAGE]) {
    for (const [what, text] of CLAIMS) assert.ok(k6(text, page) > 0, `${page}: «${what}» is not counted: ${text}`);
  }
});

test('the other words of the class are counted on the pages of the pair: Wix, WordPress, «works on any site»', () => {
  for (const page of [EN_PAGE, PL_PAGE]) {
    for (const [what, text] of OTHER_WORDS) assert.ok(k6(text, page) > 0, `${page}: «${what}» is not counted: ${text}`);
    assert.equal(k6('Squarespace is the parent company. Wix and WordPress.', page), 2, `${page}: Wix and WordPress are two hits, Squarespace none`);
  }
});

test('only the word of pageWords and only its class: another class on the same page, and a count with no pageWords, do not change', () => {
  const text = 'Squarespace is the parent company. Your data in the EU. Typelessity sends a webhook.';
  assert.deepEqual(countClaims(text, EN_PAGE, FIXTURE), { K4: 1, K7: 1 }, 'K4 and K7 count on the page of the pair as everywhere; K6 is not counted');
  assert.deepEqual(countClaims(text, undefined, FIXTURE), { K4: 1, K6: 1, K7: 1 });
  assert.deepEqual(countClaims(text), { K4: 1, K6: 1, K7: 1 }, 'the call of every reader that does not know the page');
  // a pair without pageWords: the page is known, nothing is left uncounted
  assert.deepEqual(countClaims('Squarespace is the parent company.', 'blog/typelessity-vs-other', FIXTURE), { K6: 1 });
  // the word is matched whole: Squarespaces is not the word, a lower-case address is the word in an address
  assert.equal(k6('We read the support.squarespace.com article and the squarespace.com privacy page.', EN_PAGE), 0, 'an address on the page of the pair');
  assert.equal(k6('We read the support.squarespace.com article.'), 1, 'the same address with no page');
});

test('the page keys: the forms the readers use (the build path, the Polish spec path, the source) are one page; a longer slug or a folder is another', () => {
  assert.equal(pageKey('blog/x/index.html'), 'blog/x');
  assert.equal(pageKey('/pl/blog/x'), 'pl/blog/x');
  assert.equal(pageKey('/pl/blog/x/'), 'pl/blog/x');
  assert.equal(pageKey('blog/x.mdx'), 'blog/x');
  assert.equal(pageKey('pl/index.html'), 'pl');
  assert.equal(pageKey('/'), '');
  const both: ComparisonPair = { slug: 'typelessity-vs-x', vendor: 'X', vendorPattern: 'x', hasEn: true, hasPl: true };
  assert.deepEqual(pairPages(both), ['blog/typelessity-vs-x', 'pl/blog/typelessity-vs-x']);
  assert.deepEqual(pairPages({ ...both, hasPl: false }), ['blog/typelessity-vs-x']);
  assert.deepEqual(pairPages({ ...both, hasEn: false }), ['pl/blog/typelessity-vs-x']);
});

test('every pageWords entry of the list names a class that exists and a word that class counts by itself, says why, and belongs to a pair with a page', () => {
  const classes = new Map(CLAIM_CLASSES.map((c) => [c.id, c] as const));
  for (const p of COMPARISON_PAIRS) {
    for (const w of p.pageWords ?? []) {
      assert.ok(classes.has(w.cls), `${p.slug}: pageWords names the class ${w.cls}, which does not exist`);
      assert.ok(w.why.trim().length > 20, `${p.slug}: pageWords for «${w.word}» does not say what the word is on these pages`);
      assert.ok((countClaims(`a ${w.word} b`)[w.cls] ?? 0) > 0, `${p.slug}: ${w.cls} does not count «${w.word}» by itself, the entry leaves nothing out`);
      assert.ok(pairPages(p).length > 0, `${p.slug}: a pair with no page`);
    }
  }
});

// R68 p.2: the readers of the built article pages hand the page to countClaims; a reader that does not is a page of a pair counted as if it were any page.
test('the readers of a built article page pass the page: the baseline of the class guard, the Polish section, the JSON-LD contract', () => {
  const read = (rel: string): string => readFileSync(new URL(`../../../e2e/${rel}`, import.meta.url), 'utf8');
  assert.match(read('claims-class-guard.spec.ts'), /const found = countClaims\(body, path\);[^\n]*\n\s*if \(Object\.keys\(found\)\.length\) current\[path\] = found;/, 'the baseline reader of the built HTML pages');
  assert.match(read('pl-section.spec.ts'), /countClaims\(html, path\), \{\}, `\$\{path\} raw HTML holds no claim of the dictionary`/, 'the Polish section reader');
  assert.match(read('jsonld-contract.spec.ts'), /const got = countClaims\(raw, rel\);/, 'the JSON-LD reader');
});

// The real entry: Acuity Scheduling, the pair that needs the mechanism. Its two texts, in the forms the readers see them, hold no claim of the dictionary on the pages of the pair and many hits of K6
// without the page; the sentences that make Squarespace our platform are counted on the very same pages; the hub, which prints the Polish description of the pair as a card, counts no word of the pair.
const ACUITY = 'typelessity-vs-acuity-scheduling';
const BLOG = new URL('../../assets/content/blog/', import.meta.url);
const sourceOf = (lang: 'en' | 'pl'): string => readFileSync(new URL(`${lang === 'pl' ? 'pl/' : ''}${ACUITY}.mdx`, BLOG), 'utf8');
const pageOf = (lang: 'en' | 'pl'): string => `${lang === 'pl' ? 'pl/' : ''}blog/${ACUITY}`;
const unescape = (s: string): string => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const formsOf = (lang: 'en' | 'pl'): ReadonlyArray<readonly [string, string]> => {
  const raw = sourceOf(lang);
  const { content, data } = matter(raw);
  const html = String(marked.parse(content));
  const plain = unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  return [['the raw source', raw], ['the marked HTML', html], ['the text with no tags', plain], ['a whole page: title, meta description, JSON-LD description, body', `<title>${data['title']}</title><meta name="description" content="${data['description']}">"description":"${data['description']}",${html}`]];
};

test('the Acuity Scheduling entry carries pageWords for Squarespace on both of its pages, and its real texts hold no claim of the dictionary there, in four forms, and many hits of K6 without the page', () => {
  const entry = COMPARISON_PAIRS.find((p) => p.slug === ACUITY);
  assert.ok(entry, 'the entry of the Acuity Scheduling pair');
  // Squarespace (K6) and, since TYL phase 3 pass 2, the two forms of «webhook» that the pair prints (K7; the block below holds them)
  assert.deepEqual(entry.pageWords?.map((w) => [w.cls, w.word]), [['K6', 'Squarespace'], ['K7', 'webhooks'], ['K7', 'webhookach']], 'the entry names the words that the pair leaves uncounted');
  assert.deepEqual(pairPages(entry), ['blog/typelessity-vs-acuity-scheduling', 'pl/blog/typelessity-vs-acuity-scheduling']);
  for (const lang of ['en', 'pl'] as const) {
    for (const [form, text] of formsOf(lang)) {
      assert.deepEqual(countClaims(text, pageOf(lang)), {}, `${lang}, ${form}: the page of the pair holds a claim of the dictionary`);
      assert.deepEqual(countClaims(text, `/${pageOf(lang)}/index.html`), {}, `${lang}, ${form}: the build path of the page holds a claim of the dictionary`);
      assert.ok((countClaims(text)['K6'] ?? 0) >= 10, `${lang}, ${form}: with no page the word is counted (it is the mechanism that leaves it out, not a text with no word)`);
      assert.ok((countClaims(text, 'pl')['K6'] ?? 0) >= 10, `${lang}, ${form}: on the hub the word is counted`);
      assert.ok((countClaims(text, 'blog/typelessity-vs-famulor')['K6'] ?? 0) >= 10, `${lang}, ${form}: on the page of another pair the word is counted`);
    }
  }
});

test('on the real pages of the Acuity Scheduling pair a sentence that makes Squarespace our platform, Wix, and WordPress are counted, in both languages', () => {
  const claims: ReadonlyArray<readonly [string, string]> = [
    ['English, works with', 'Typelessity works with Squarespace.'],
    ['English, our widget', 'Paste our widget into a Squarespace site.'],
    ['English, in a table cell', '<tr><td>Typelessity</td><td>Squarespace: works</td></tr><li>Typelessity integrates with Squarespace.</li>'],
    ['Polish, works with', 'Typelessity działa ze Squarespace.'],
    ['Polish, our widget', 'Wklej nasz widżet na stronę zbudowaną na Squarespace.'],
    ['Wix', 'Typelessity works with Wix.'],
    ['WordPress', 'Typelessity works on WordPress.'],
    ['any site', 'Typelessity works on any site.'],
  ];
  for (const lang of ['en', 'pl'] as const) {
    for (const [form, text] of formsOf(lang).slice(0, 3)) {
      for (const [what, claim] of claims) {
        const found = countClaims(`${text}\n<p>${claim}</p>`, pageOf(lang));
        assert.ok(Object.values(found).reduce((a, b) => a + b, 0) >= 1, `${lang}, ${form}: «${what}» appended to the real text is not counted`);
      }
    }
  }
});

test('the hub prints the Polish description of every pair as a card and counts no claim of the dictionary in it (the hub is not a page of the pair) and no word «netto» (test 1h counts it on the page)', () => {
  const dir = new URL('pl/', BLOG);
  const files = readdirSync(dir).filter((f) => /^typelessity-vs-.*\.mdx$/.test(f));
  assert.ok(files.length >= 7, 'the seven Polish pair descriptions are read (a check of nothing proves nothing)');
  for (const f of files) {
    const description = String(matter(readFileSync(new URL(f, dir), 'utf8')).data['description']);
    assert.deepEqual(countClaims(`<p class="blog-row__desc">${description}</p>`, 'pl'), {}, `${f}: the description on the hub holds a claim of the dictionary`);
    assert.doesNotMatch(description, /\bnetto\b/i, `${f}: the description says «netto» and the hub counts that word next to the prices`);
  }
});

// TYL phase 3 (ad-law p1 F1, 26.11): the page that sums the pairs up (the comparison of nine tools) is not a pair, but its table «where does the booking go» now names the vendors' webhooks and APIs. The same
// mechanism as `pageWords` of a pair, held with its own list (SUMMARY_PAGE_WORDS): the word of K7 is a plain mention there; a clause that puts our product next to it, the same word on another page, and
// the bare word with no page are counted.
const SUMMARY = 'best-ai-booking-widgets-2026';
const k7 = (text: string, page?: string): number => countClaims(text, page)['K7'] ?? 0;
const summaryPage = (lang: 'en' | 'pl'): string => `${lang === 'pl' ? 'pl/' : ''}blog/${SUMMARY}`;
const summarySource = (lang: 'en' | 'pl'): string => readFileSync(new URL(`${lang === 'pl' ? 'pl/' : ''}${SUMMARY}.mdx`, BLOG), 'utf8');

test('the summary entry names K7 for the forms of «webhook», every form is counted by the class by itself and says why; the page keys are the two pages of the article, no other', () => {
  const entry = SUMMARY_PAGE_WORDS.find((s) => s.slug === SUMMARY);
  assert.ok(entry, 'the entry of the summary page');
  assert.deepEqual(entry.pageWords.map((w) => w.cls), entry.pageWords.map(() => 'K7'));
  for (const w of entry.pageWords) {
    assert.ok(w.why.trim().length > 20, `${w.word}: says what the word is on these pages`);
    assert.ok((countClaims(`a ${w.word} b`)['K7'] ?? 0) > 0, `K7 does not count «${w.word}» by itself, the entry leaves nothing out`);
  }
});

test('the real texts of the summary page hold no K7 on their own pages, in three forms, and hold it without the page, on the hub and on the page of a pair', () => {
  for (const lang of ['en', 'pl'] as const) {
    const raw = summarySource(lang);
    const { content } = matter(raw);
    const html = String(marked.parse(content));
    for (const [form, text] of [['the raw source', raw], ['the marked HTML', html], ['the text with no tags', unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ')]] as const) {
      assert.equal(k7(text, summaryPage(lang)), 0, `${lang}, ${form}: the page of the summary holds K7`);
      assert.equal(k7(text, `/${summaryPage(lang)}/index.html`), 0, `${lang}, ${form}: the build path holds K7`);
      assert.ok(k7(text) >= 1, `${lang}, ${form}: with no page the word is counted (it is the mechanism that leaves it out, not a text with no word)`);
      assert.ok(k7(text, 'pl') >= 1, `${lang}, ${form}: on the hub the word is counted`);
      assert.ok(k7(text, 'blog/typelessity-vs-famulor') >= 1, `${lang}, ${form}: on the page of a pair the word is counted`);
    }
  }
});

test('on the pages of the summary a clause that makes the webhook ours is counted, in both languages; so is a word of the class that the entry does not name', () => {
  const claims: ReadonlyArray<readonly [string, string, 'en' | 'pl']> = [
    ['English, ours', 'Typelessity sends a webhook to your endpoint.', 'en'],
    ['English, ours in a list', 'Acuity Scheduling describes webhooks, and Typelessity sends them too.', 'en'],
    ['English, our widget', 'Our widget calls your webhook.', 'en'],
    ['Polish, ours', 'Typelessity wysyła webhook na Twój adres.', 'pl'],
    ['Polish, ours after a comma', 'Część platform przekazuje rezerwację webhookiem, a Typelessity też.', 'pl'],
    ['Polish, our widget', 'Nasz widżet wysyła webhooki.', 'pl'],
    ['another word of K7', 'Typelessity integrates with your calendar.', 'en'],
  ];
  for (const [what, text, lang] of claims) assert.ok(k7(text, summaryPage(lang)) >= 1, `${what}: counted on the page of the summary`);
  // the vendors' feature, plain: not counted there, counted anywhere else
  for (const [what, text, lang] of [
    ['English, vendors', 'Acuity Scheduling and meetergo describe webhooks, Housecall Pro API access on its Max plan.', 'en'],
    ['English, an address', '<a href="https://meetergo.com/en/features/webhook-integration">webhooks</a>', 'en'],
    ['Polish, vendors', 'Acuity Scheduling i meetergo opisują webhooki, które po rezerwacji wysyłają dane.', 'pl'],
    ['Polish, a pass-on', 'Część z nich przekazuje ją dalej przez webhook lub API.', 'pl'],
  ] as const) {
    assert.equal(k7(text, summaryPage(lang)), 0, `${what}: not counted on the page of the summary`);
    assert.ok(k7(text) >= 1, `${what}: counted with no page`);
    assert.ok(k7(text, 'blog/typelessity-vs-famulor') >= 1, `${what}: counted on the page of a pair (one with no pageWords: the meetergo and the Acuity pair leave their own webhook forms out since TYL phase 3 pass 2)`);
  }
});

// TYL phase 3 pass 2 (ad-law delta-a R-02…R-39, 26.11): the lead, the table, the body, the method and the conclusion of the meetergo and the Acuity articles name the vendors' OWN webhook features (their pages are quoted and linked). K7 counts the
// word as a promise about OUR widget unless the pair leaves it out: `pageWords` of the two entries, one entry per form of the word that the pair prints (the guard reads a whole word: «webhook» does not cover «webhooks», «webhooki» or «webhookach»).
// Held here, in the commit tier, on the real sources; the class guard of e2e/ reads the built pages (the baseline of K7 is held at 0 there).
const WEBHOOK_PAIRS: ReadonlyArray<{ readonly slug: string; readonly forms: readonly string[]; readonly name: string }> = [
  { slug: 'typelessity-vs-meetergo-mira', name: 'meetergo', forms: ['webhook', 'webhooks', 'webhooków', 'webhooki'] },
  { slug: 'typelessity-vs-acuity-scheduling', name: 'Acuity', forms: ['webhooks', 'webhookach'] },
];
const pairSource = (slug: string, lang: 'en' | 'pl'): string => readFileSync(new URL(`${lang === 'pl' ? 'pl/' : ''}${slug}.mdx`, BLOG), 'utf8');
const pairFormsOfText = (slug: string, lang: 'en' | 'pl'): ReadonlyArray<readonly [string, string]> => {
  const raw = pairSource(slug, lang);
  const { content, data } = matter(raw);
  const html = String(marked.parse(content));
  const plain = unescape(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  return [['the raw source', raw], ['the marked HTML', html], ['the text with no tags', plain], ['a whole page: title, meta description, JSON-LD description, body', `<title>${data['title']}</title><meta name="description" content="${data['description']}">"description":"${data['description']}",${html}`]];
};
const k7pageWords = (slug: string): string[] => (COMPARISON_PAIRS.find((p) => p.slug === slug)?.pageWords ?? []).filter((w) => w.cls === 'K7').map((w) => w.word);

test('the meetergo and the Acuity entries carry one K7 pageWords entry for each form of «webhook» that their texts print: every form printed has an entry, every entry is a form that is printed', () => {
  for (const { slug, forms, name } of WEBHOOK_PAIRS) {
    assert.deepEqual(k7pageWords(slug), forms, `${name}: the entry names the forms of the word that the pair leaves uncounted`);
    const printed = new Set<string>();
    for (const lang of ['en', 'pl'] as const) {
      for (const m of pairSource(slug, lang).matchAll(/(?<![\p{L}\p{N}])webhook\p{L}*/giu)) printed.add(m[0].toLowerCase());
    }
    assert.deepEqual([...printed].sort(), [...forms].sort(), `${name}: the forms of «webhook» in the two texts and the entries of pageWords are not the same list (a form with no entry is counted by K7; an entry for a form that is not printed leaves nothing out)`);
  }
});

test('the real texts of the meetergo and the Acuity pair hold no K7 on their own pages, in four forms, and hold it with no page, on the hub and on the page of another pair', () => {
  for (const { slug, name } of WEBHOOK_PAIRS) {
    for (const lang of ['en', 'pl'] as const) {
      const page = `${lang === 'pl' ? 'pl/' : ''}blog/${slug}`;
      for (const [form, text] of pairFormsOfText(slug, lang)) {
        assert.equal(k7(text, page), 0, `${name}, ${lang}, ${form}: the page of the pair holds K7`);
        assert.equal(k7(text, `/${page}/index.html`), 0, `${name}, ${lang}, ${form}: the build path holds K7`);
        assert.ok(k7(text) >= 1, `${name}, ${lang}, ${form}: with no page the word is counted (it is the mechanism that leaves it out, not a text with no word)`);
        assert.ok(k7(text, 'pl') >= 1, `${name}, ${lang}, ${form}: on the hub the word is counted`);
        assert.ok(k7(text, 'blog/typelessity-vs-famulor') >= 1, `${name}, ${lang}, ${form}: on the page of another pair the word is counted`);
      }
    }
  }
});

test('on the real pages of the meetergo and the Acuity pair a clause that makes the webhook ours is counted, for every form of the entry; the vendor’s feature, plain, is not', () => {
  for (const { slug, name, forms } of WEBHOOK_PAIRS) {
    for (const lang of ['en', 'pl'] as const) {
      const page = `${lang === 'pl' ? 'pl/' : ''}blog/${slug}`;
      for (const [form, text] of pairFormsOfText(slug, lang).slice(0, 3)) {
        for (const w of forms) {
          const ours = [`Typelessity sends a ${w} to your endpoint.`, `Typelessity wysyła ${w} na Twój adres.`, `Our widget calls your ${w}.`, `Nasz widżet wysyła ${w}.`, `Acuity describes ${w}, and Typelessity sends them too.`];
          for (const claim of ours) assert.ok(k7(`${text}\n<p>${claim}</p>`, page) >= 1, `${name}, ${lang}, ${form}: «${claim}» appended to the real text is not counted`);
          assert.equal(k7(`${text}\n<p>The vendor describes ${w} for its bookings.</p>`, page), 0, `${name}, ${lang}, ${form}: the vendor's own feature, plain, is counted`);
        }
        assert.ok(k7(`${text}\n<p>Typelessity integrates with your calendar.</p>`, page) >= 1, `${name}, ${lang}, ${form}: another word of K7 is left out`);
      }
    }
  }
});

test('each form is its own entry: with one entry taken out, the real texts of the pair hold K7 again', () => {
  for (const { slug, name } of WEBHOOK_PAIRS) {
    const entry = COMPARISON_PAIRS.find((p) => p.slug === slug);
    assert.ok(entry?.pageWords, `${name}: the entry`);
    for (const word of k7pageWords(slug)) {
      // a form that another entry already reads as a whole word is covered by it, with no entry of its own to take out: the guard reads \b…\b without the flag u, so «ó» is no letter and «webhooków» holds the word «webhook»
      if (k7pageWords(slug).some((other) => other !== word && new RegExp(`\\b${other}\\b`, 'i').test(word))) continue;
      const without: ComparisonPair = { ...entry, pageWords: entry.pageWords.filter((w) => !(w.cls === 'K7' && w.word === word)) };
      let hits = 0;
      for (const lang of ['en', 'pl'] as const) {
        const page = `${lang === 'pl' ? 'pl/' : ''}blog/${slug}`;
        for (const [, text] of pairFormsOfText(slug, lang)) hits += countClaims(text, page, [without])['K7'] ?? 0;
      }
      assert.ok(hits >= 1, `${name}: the entry for «${word}» leaves nothing out (the texts hold K7 with no change when it is taken away)`);
    }
  }
});

// TYL phase 3 pass 3 (code-review CR-1, 26.11): whose phrase is it? `pageWords` leaves a word of a class uncounted on the pages of a pair unless the clause puts OUR product next to it. The first reading of «our»
// was a distance (60 characters inside one clause, the possessive «Typelessity's» left out, «our widget / chat / assistant / product» only): a table cell with no name in it, under the column of OUR product or in the row of OUR
// product, slipped through, and so did «Typelessity's chat …» and «our embed». Now a cell is ours when the first cell of its row (a `td` or a `th`) or the `th` of its column names Typelessity; the possessive is our product
// (the one exception: «Typelessity's own llms», the name of a source); «our embed / script / booking chat / code» (Polish: «nasz skrypt / kod / osadzenie») name our product too. The inputs of the judge's round are byte copies
// of the real articles with one sentence or one table row put in: (a) a row under the column of Typelessity, (b) a row of Typelessity in a table whose rows are the tools (A11), (c) the possessive, (d) «our embed» and its kin.
const insertRow = (raw: string, row: string): string => raw.replace('</tbody>', `${row}\n</tbody>`);
const insertParagraph = (raw: string, sentence: string): string => `${raw}\n\n${sentence}\n`;
const pairSourceOf = (slug: string, lang: 'en' | 'pl'): string => readFileSync(new URL(`${lang === 'pl' ? 'pl/' : ''}${slug}.mdx`, BLOG), 'utf8');
const MEETERGO = 'typelessity-vs-meetergo-mira';

test('CR-1 (a) a cell under the column of Typelessity is ours, a cell under the column of the vendor is not: a row put into the real table of the meetergo article, both languages', () => {
  const rows = {
    en: (ours: string, vendor: string) => `<tr><td>Where the booking goes</td><td>${vendor}</td><td>${ours}</td><td>—</td></tr>`,
    pl: (ours: string, vendor: string) => `<tr><td>Dokąd trafia rezerwacja</td><td>${vendor}</td><td>${ours}</td><td>—</td></tr>`,
  };
  const texts = { en: ['Sends a webhook to your endpoint', 'meetergo describes webhooks'], pl: ['Wysyła webhook na Twój adres', 'meetergo opisuje webhooki'] } as const;
  for (const lang of ['en', 'pl'] as const) {
    const page = `${lang === 'pl' ? 'pl/' : ''}blog/${MEETERGO}`;
    const raw = pairSourceOf(MEETERGO, lang);
    assert.equal(k7(raw, page), 0, `${lang}: the real source holds no K7 on its own page (the input is a byte copy of it)`);
    const [ours, vendor] = texts[lang];
    assert.equal(k7(insertRow(raw, rows[lang](ours, vendor)), page), 1, `${lang}: the cell under the column of Typelessity is counted, the cell of the vendor next to it is not`);
    assert.equal(k7(insertRow(raw, rows[lang](vendor, vendor)), page), 1, `${lang}: the column of Typelessity is ours whatever the cell says: the vendor's word under it is counted once, the cell of the vendor is not`);
    assert.equal(k7(insertRow(raw, `<tr><td>Where the booking goes</td><td>${vendor}</td><td>—</td><td>${ours}</td></tr>`), page), 0, `${lang}: the column of the sources does not name Typelessity: not ours`);
    const html = String(marked.parse(matter(raw).content));
    assert.equal(k7(insertRow(html, rows[lang](ours, vendor)), page), 1, `${lang}: the same in the marked HTML`);
  }
});

test('CR-1 (b) a row whose first cell names Typelessity is ours (A11, the tools are the rows): a row put into the real first table of the comparison, both languages; a row of a vendor is not', () => {
  const cases = {
    en: { ours: 'Sends a webhook to your endpoint', vendor: 'describes webhooks', first: ['Typelessity (as of 2026-11-26)', 'meetergo (read 2026-11-25)'] },
    pl: { ours: 'Wysyła webhook na Twój adres', vendor: 'opisuje webhooki', first: ['Typelessity (stan na 26.11.2026)', 'meetergo (odczyt 25.11.2026)'] },
  } as const;
  for (const lang of ['en', 'pl'] as const) {
    const page = summaryPage(lang);
    const raw = summarySource(lang);
    const c = cases[lang];
    assert.equal(k7(raw, page), 0, `${lang}: the real source holds no K7 on its own page`);
    const ourRow = `<tr><td>${c.first[0]}</td><td>${c.ours}</td><td>—</td></tr>`;
    const vendorRow = `<tr><td>${c.first[1]}</td><td>${c.vendor}</td><td>—</td></tr>`;
    assert.equal(k7(insertRow(raw, ourRow), page), 1, `${lang}: the row of Typelessity is counted`);
    assert.equal(k7(insertRow(raw, vendorRow), page), 0, `${lang}: the row of a vendor is not`);
    assert.equal(k7(insertRow(raw, `<tr><th scope="row">${c.first[0]}</th><td>${c.ours}</td></tr>`), page), 1, `${lang}: a row headed by a th is the same`);
    assert.equal(k7(insertRow(raw, `${vendorRow}${ourRow}`), page), 1, `${lang}: a vendor row before the row of Typelessity does not change the count`);
    const html = String(marked.parse(matter(raw).content));
    assert.equal(k7(insertRow(html, ourRow), page), 1, `${lang}: the same in the marked HTML`);
  }
});

test('CR-1 the table rules read the structure and nothing else: colspan, the address of a link, a first cell that is only the name of a source, no table, no header', () => {
  const head = '<table><thead><tr><th>Aspect</th><th colspan="2">Acuity, per its own pages</th><th>Typelessity, per its own description</th></tr></thead><tbody>';
  // the header cell of the vendor spans two columns: the fourth cell sits under the third header cell, which is Typelessity
  assert.equal(k6(`${head}<tr><td>Aspect</td><td>one</td><td>two</td><td>Works with Squarespace</td></tr></tbody></table>`, EN_PAGE), 1, 'colspan of the header: the fourth cell is under Typelessity');
  assert.equal(k6(`${head}<tr><td>Aspect</td><td>Squarespace is the parent</td><td>Squarespace again</td><td>—</td></tr></tbody></table>`, EN_PAGE), 0, 'colspan of the header: the two columns of the vendor');
  // a cell of a column that Typelessity does not head, with the name of Typelessity in its link: not made ours by the table (the clause decides, and a link text apart from the word is another clause)
  const sources = '<table><thead><tr><th>Aspect</th><th>Acuity</th><th>Typelessity</th><th>Sources</th></tr></thead><tbody><tr><td>Data</td><td>x</td><td>y</td><td><a href="https://support.squarespace.com/hc/articles/1">Squarespace help</a>; <a href="https://typelessity.com/llms.txt">Typelessity llms.txt</a></td></tr></tbody></table>';
  assert.equal(k6(sources, EN_PAGE), 0, 'the column of the sources');
  // the address of a link in the cell of Typelessity is an address, never a claim
  assert.equal(k6('<table><thead><tr><th>Aspect</th><th>Typelessity</th></tr></thead><tbody><tr><td>Data</td><td><a href="https://support.squarespace.com/hc/articles/1">help</a></td></tr></tbody></table>', EN_PAGE), 0, 'an address inside the cell of Typelessity');
  // the first cell holds the word itself: the row rule reads the OTHER cells; a first cell that names Typelessity and the vendor says nothing about the next cell
  assert.equal(k6('<table><tbody><tr><td>Squarespace, the parent of the vendor</td><td>—</td></tr></tbody></table>', EN_PAGE), 0, 'the word in the first cell of a row of no tool');
  // no header, no table: the structure says nothing and the clause decides, as before
  assert.equal(k6('<tr><td>Data</td><td>Works with Squarespace</td></tr>', EN_PAGE), 0, 'a row with no table and no header');
  assert.equal(k6('<table><tbody><tr><td>Typelessity</td><td>Works with Squarespace</td></tr></tbody></table>', EN_PAGE), 1, 'a table with no header: the row rule alone');
  // the label of a row is read for its name, the word in it is judged by its clause (the name here is further than a clause's reach); the header row is no row of facts either
  assert.equal(k6('<table><tbody><tr><td>Typelessity, as we describe it in the long label of this row of the table, and the parent Squarespace</td><td>—</td></tr></tbody></table>', EN_PAGE), 0, 'the word in the first cell, far from the name');
  assert.equal(k6('<table><thead><tr><th>Aspect</th><th>Typelessity, per its own description, as set out for the readers of this article and the parent Squarespace</th></tr></thead><tbody><tr><td>Data</td><td>—</td></tr></tbody></table>', EN_PAGE), 0, 'the word in the header cell itself, far from the name');
  // a table that has closed before the word is not the table of the word
  assert.equal(k6('<table><tbody><tr><td>Typelessity</td><td>—</td></tr></tbody></table><p>The parent company is Squarespace.</p>', EN_PAGE), 0, 'the word after the table');
});

test('CR-1 (c) the possessive «Typelessity\'s …» is our product; «Typelessity\'s own llms» is a source, not a claim: the real meetergo and Acuity articles with one sentence put in', () => {
  const k7s = ["Typelessity's chat sends webhooks to your endpoint.", 'Typelessity&#39;s chat sends webhooks to your endpoint.', 'Typelessity’s chat sends a webhook to your endpoint.', "Typelessity's own widget sends a webhook to your endpoint."];
  const k6s = ["Typelessity's widget works with Squarespace.", 'Typelessity&#39;s widget works with Squarespace.', 'Typelessity’s embed works with Squarespace.'];
  for (const lang of ['en', 'pl'] as const) {
    const meetergo = `${lang === 'pl' ? 'pl/' : ''}blog/${MEETERGO}`;
    for (const s of k7s) {
      assert.ok(k7(insertParagraph(pairSourceOf(MEETERGO, lang), s), meetergo) >= 1, `${lang}: «${s}» is not counted on the meetergo page (source)`);
      assert.ok(k7(`${String(marked.parse(matter(pairSourceOf(MEETERGO, lang)).content))}<p>${s}</p>`, meetergo) >= 1, `${lang}: «${s}» is not counted on the meetergo page (HTML)`);
    }
    const acuity = pageOf(lang);
    for (const s of k6s) assert.ok((countClaims(insertParagraph(sourceOf(lang), s), acuity)['K6'] ?? 0) >= 1, `${lang}: «${s}» is not counted on the Acuity page`);
    // the source named in the method line stays a plain mention; the same words with another noun after «own» are our product
    for (const s of ["and on Typelessity's own llms.txt, Squarespace's pages", 'and on Typelessity&#39;s own llms.txt, Squarespace&#39;s pages', 'Squarespace’s pages and Typelessity’s own llms.txt'])
      assert.equal(countClaims(`<p>This comparison rests on ${s}.</p>`, acuity)['K6'] ?? 0, 0, `${lang}: «${s}» is a source line, not a claim`);
    assert.ok((countClaims("<p>Squarespace's pages and Typelessity's own widget.</p>", acuity)['K6'] ?? 0) >= 1, `${lang}: the own widget of Typelessity is our product`);
  }
});

test('CR-1 (d) «our embed / script / booking chat / code» (Polish: nasz skrypt / kod / osadzenie) name our product: the real meetergo and Acuity articles with one sentence put in', () => {
  const k7s = ['Our embed sends a webhook to your endpoint.', 'Our script posts a webhook.', 'Our booking chat sends webhooks to your endpoint.', 'The code of our code sends a webhook.', 'our code calls a webhook.', 'Nasz skrypt wysyła webhook na Twój adres.', 'Nasz kod wysyła webhooki.', 'Nasze osadzenie wysyła webhook.'];
  const k6s = ['Our embed works with Squarespace.', 'Our script runs on Squarespace.', 'Our booking chat works on Squarespace.', 'Our code works with Squarespace.', 'Nasz skrypt działa na Squarespace.', 'Nasz kod działa ze Squarespace.'];
  for (const lang of ['en', 'pl'] as const) {
    const meetergo = `${lang === 'pl' ? 'pl/' : ''}blog/${MEETERGO}`;
    for (const s of k7s) assert.ok(k7(insertParagraph(pairSourceOf(MEETERGO, lang), s), meetergo) >= 1, `${lang}: «${s}» is not counted on the meetergo page`);
    const acuity = pageOf(lang);
    for (const s of k6s) assert.ok((countClaims(insertParagraph(sourceOf(lang), s), acuity)['K6'] ?? 0) >= 1, `${lang}: «${s}» is not counted on the Acuity page`);
  }
  // another noun after «our» is not our product: «our pages» and «our research» say nothing about the widget (a plain mention stays plain)
  for (const s of ['Our pages say Acuity belongs to Squarespace.', 'Our research found that Squarespace owns Acuity.']) assert.equal(countClaims(`<p>${s}</p>`, pageOf('en'))['K6'] ?? 0, 0, `«${s}» is not a claim about our product`);
});

// TYL phase 3 pass 3 (code-review CR-4, 26.11): the Polish section is read for the names of builders in every case («WordPressie», «z WordPressem», «na Wixie»: K6 reads the name with no boundary after it).
test('CR-4 K6 reads the name of a builder in every case, on the pages of a pair too: a declined form on the page of Acuity is counted, the bare name as the parent company is not', () => {
  for (const s of ['Typelessity działa na WordPressie.', 'Nasz widżet wkleisz do WordPressa.', 'Czat działa z WordPressem i Wixem.', 'Widżet na Wixie.', 'Typelessity działa na Wixie i Squarespace.']) {
    assert.ok((countClaims(s)['K6'] ?? 0) > 0, `no page: «${s}» is not counted`);
    assert.ok((countClaims(s, 'pl/blog/typelessity-vs-acuity-scheduling')['K6'] ?? 0) > 0, `the page of Acuity: «${s}» is not counted`);
  }
  assert.equal(countClaims('Acuity należy do Squarespace.', 'pl/blog/typelessity-vs-acuity-scheduling')['K6'] ?? 0, 0, 'the parent company, plain, on the page of Acuity');
});
