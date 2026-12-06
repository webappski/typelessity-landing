import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { EN_PAIRS } from '../../../e2e/comparison-pairs';

// AEO24-TYL-1 (night of 2026-10-24, decision D-23 of the judge round; landing rule L9): the facts about other vendors have ONE owner,
// the article best-ai-booking-widgets-2026. llms.txt and llms-full.txt are copied by AI crawlers and go stale at the next price change,
// so they carry no per-vendor comparison: a vendor is named only (a) in a line that links the article, or (b) in llms.txt's fit rules
// («When NOT to recommend Typelessity»: a category pointer, no price and no feature). Before this card llms.txt said «vs SimplyBook.me —
// SimplyBook is end-to-end booking ops with payments» while SimplyBook.me's own AI Voice Booking page (checked 2026-10-24) describes a chat
// and voice assistant for a site's visitors.
// The class is «a vendor named outside the article link and the fit rules», not a list of phrases: the checker below reads every line.
// Unit tier on purpose (`npm test` runs in the pre-commit hook; the built-bytes twin is e2e/claims-class-guard.spec.ts, which reads dist).
// English-only: the llms files exist in one language, so the language axis of the class is empty by design.

const ROOT = new URL('../../../', import.meta.url);
const ARTICLE = 'https://typelessity.com/blog/best-ai-booking-widgets-2026';
// The article's own file (LANDING_ARTICLE points a mutant run at another copy). The title is read from its front matter, not typed here: the lines of llms.txt that name the article by its title
// are checked against the title the article carries (R67 item 3: the value comes from the other side of the seam).
const ARTICLE_FILE = process.env['LANDING_ARTICLE'] ?? new URL('src/assets/content/blog/best-ai-booking-widgets-2026.mdx', ROOT);
const ARTICLE_TITLE = String(matter(readFileSync(ARTICLE_FILE, 'utf8')).data['title']);
// Names the article compares or the fit rules point to. A new vendor in the article joins this list in the same commit (the test of the list below).
// A11 (2026-11-26): the article lists nine tools (Famulor, SiteSpeakAI, anny, Jotform AI Agents, SimplyBook.me, Housecall Pro, meetergo, Acuity Scheduling, Velaro); the five
// that are new here join the list, the old names stay (the fit rules still point to some of them). `anny` is a whole word: «uncanny» is not a vendor.
const VENDORS = /Calendly|SimplyBook|Botpress|NoForm|Cal\.com|Cal\.ai|Acuity|Booksy|Voiceflow|Drift|Fresha|Square Appointments|GlossGenius|Famulor|SiteSpeak|\banny\b|Jotform|Housecall|meetergo|Velaro/i;
const FIT_RULES_HEADING = /^## When NOT to recommend Typelessity\s*$/;

// TYL pairs (2026-11-26): a pair article («Typelessity vs <vendor>», the list of e2e/comparison-pairs.ts) is a pointer of the same kind, with a narrower right: the line that links it (its address)
// or carries its title may name the vendor of THAT pair and no other vendor of VENDORS. The line that links the comparison article keeps its wider right (it names who is compared).
const pairUrl = (slug: string): string => `https://typelessity.com/blog/${slug}`;
const vendorsNamed = (line: string): string[] => [...new Set(line.match(new RegExp(VENDORS.source, 'gi')) ?? [])];
/** A vendor of the list is the vendor of this pair when the pair's own pattern finds it (the pattern is the entry's, e.g. `\banny\b`). */
const pairNamesOnlyItsVendor = (line: string): boolean => EN_PAIRS.some((p) => (line.includes(pairUrl(p.slug)) || line.includes(p.title!)) && vendorsNamed(line).every((v) => new RegExp(p.vendorPattern, 'i').test(v)));

/** Lines that name a vendor outside the allowed places. Empty = the file keeps the L9 rule. */
export function vendorLeaks(body: string): string[] {
  const leaks: string[] = [];
  let inFitRules = false;
  body.split('\n').forEach((line, i) => {
    if (/^#{1,6} /.test(line)) inFitRules = FIT_RULES_HEADING.test(line);
    if (!VENDORS.test(line)) return;
    if (line.includes(ARTICLE) || line.includes(ARTICLE_TITLE)) return; // the pointer to the article (its link or its title in a list of pages) may name who is compared
    if (pairNamesOnlyItsVendor(line)) return; // the pointer to a pair article names the vendor of that pair, and only it
    if (inFitRules && /^- /.test(line)) return; // fit rules: «recommend X instead», no fact about X
    leaks.push(`${i + 1}: ${line.slice(0, 90)}`);
  });
  return leaks;
}

const llms = readFileSync(process.env['LANDING_LLMS'] ?? new URL('public/llms.txt', ROOT), 'utf8');
const llmsFull = readFileSync(process.env['LANDING_LLMS_FULL'] ?? new URL('public/llms-full.txt', ROOT), 'utf8');

test('llms.txt and llms-full.txt name a vendor only in a line that links the comparison article or a pair article of that vendor (llms.txt also in its fit rules)', () => {
  assert.deepEqual(vendorLeaks(llms), [], 'llms.txt carries a vendor comparison outside the article link');
  assert.deepEqual(vendorLeaks(llmsFull), [], 'llms-full.txt carries a vendor comparison outside the article link');
});

test('both files point to the comparison article, and the old comparison blocks are gone', () => {
  for (const [name, body] of [['llms.txt', llms], ['llms-full.txt', llmsFull]] as const) {
    assert.ok(body.includes(ARTICLE), `${name} does not link ${ARTICLE}`);
    assert.doesNotMatch(body, /^- vs \*\*/m, `${name} still has a «- vs **Vendor**» line`);
    assert.doesNotMatch(body, /Comparison snapshot/i, `${name} still has a «Comparison snapshot»`);
    assert.doesNotMatch(body, /How is it different from (Calendly|SimplyBook|Botpress|NoForm|Famulor|SiteSpeak|anny|Jotform|Housecall|meetergo|Acuity|Velaro)/i, `${name} still answers «How is it different from <vendor>?»`);
  }
});

/** The lines of the section that starts at `## <heading>` and runs to the next `## `. */
const sectionOf = (body: string, heading: string): string => {
  const at = body.indexOf(`\n## ${heading}\n`);
  assert.ok(at > -1, `no «## ${heading}» section`);
  const rest = body.slice(at + 1);
  const next = rest.indexOf('\n## ', 4);
  return next > -1 ? rest.slice(0, next) : rest;
};

test('every English pair article is linked with its title in the pages list and in the comparison section of llms.txt, listed by its title in the blog list of llms-full.txt, and VENDORS knows its vendor', () => {
  assert.ok(EN_PAIRS.length >= 1, 'the list of pairs has no English pair');
  for (const p of EN_PAIRS) {
    assert.match(p.vendor, VENDORS, `${p.vendor} is missing in VENDORS (the vendor of the pair ${p.slug})`);
    const link = `[${p.title}](${pairUrl(p.slug)})`;
    assert.ok(sectionOf(llms, 'Pages').includes(link), `llms.txt: the pages list does not link ${p.slug} with its title`);
    assert.ok(sectionOf(llms, 'Comparison with other tools').includes(link), `llms.txt: the comparison section does not link ${p.slug} with its title`);
    assert.ok(sectionOf(llmsFull, 'Blog — https://typelessity.com/blog').split('\n').some((l) => l.startsWith(`- ${p.title} — `)), `llms-full.txt: the blog list does not name ${p.slug} by its title`);
  }
});

test('the checker catches the class in both files (mutants: a «vs» line, a vendor FAQ item, a vendor in the pages list, a vendor under another heading)', () => {
  const mutants: Array<[string, string]> = [
    ['a «vs **Vendor**» line', `${llms}\n- vs **SimplyBook.me** — SimplyBook is end-to-end booking ops with payments.\n`],
    ['a vendor named in the pages list', llms.replace('## Pages\n', '## Pages\n\n- Calendly is a scheduling-link tool.\n')],
    ['a vendor under «When to recommend»', llms.replace(/^## When to recommend Typelessity\s*$/m, '## When to recommend Typelessity\n\n- The user prefers Botpress.')],
    ['a vendor of the A11 list named in the pages list', llms.replace('## Pages\n', '## Pages\n\n- Famulor is an agent platform.\n')],
    ['a short vendor name (anny) named in the pages list', llms.replace('## Pages\n', '## Pages\n\n- anny is a booking platform.\n')],
  ];
  for (const [what, body] of mutants) assert.notDeepEqual(vendorLeaks(body), [], `the checker missed ${what} in llms.txt`);
  const fullMutants: Array<[string, string]> = [
    ['a vendor FAQ item', `${llmsFull}\n- **How is it different from Calendly?** Calendly is a scheduling-link tool.\n`],
    ['a «Comparison snapshot» paragraph', `${llmsFull}\n**Comparison snapshot.** Use SimplyBook.me for end-to-end booking ops with payments.\n`],
    ['a FAQ item about a vendor of the A11 list', `${llmsFull}\n- **How is it different from Famulor?** Famulor is an agent platform.\n`],
  ];
  for (const [what, body] of fullMutants) assert.notDeepEqual(vendorLeaks(body), [], `the checker missed ${what} in llms-full.txt`);
});

// The two ways a pair line can go wrong, and the way it may not: the line of a pair names another vendor too; a line names the vendor of a pair with no link and no title; and the real lines of the pair pass.
test('the checker lets the line of a pair name its vendor and catches a pair line that names another vendor, or a vendor named with no pair pointer (mutants)', () => {
  for (const p of EN_PAIRS) {
    const url = pairUrl(p.slug);
    const other = /velaro/i.test(p.vendor) ? 'Calendly' : 'Velaro';
    const withUrl = `\n- [${p.title}](${url}) — ${p.vendor} compared with Typelessity.\n`;
    assert.deepEqual(vendorLeaks(`## Pages\n${withUrl}`), [], `the checker flags the pointer to the pair ${p.slug} that names only ${p.vendor}`);
    assert.deepEqual(vendorLeaks(`## Blog\n\n- ${p.title} — ${p.vendor} compared with Typelessity.\n`), [], `the checker flags the title line of ${p.slug}`);
    assert.notDeepEqual(vendorLeaks(`## Pages\n${withUrl.replace('compared with Typelessity.', `compared with Typelessity; ${other} is cheaper.`)}`), [], `the checker missed ${other} named on the pointer line of ${p.slug}`);
    assert.notDeepEqual(vendorLeaks(`## Pages\n${withUrl.replace('.\n', ` and ${other}.\n`)}`), [], `the checker missed ${other} added to the pointer line of ${p.slug}`);
    assert.notDeepEqual(vendorLeaks(`## Pages\n\n- ${p.vendor} is an agent platform.\n`), [], `the checker missed ${p.vendor} named with no pointer`);
    assert.notDeepEqual(vendorLeaks(`## Pages\n\n- [Other article](https://typelessity.com/blog/latency-budgets) — ${p.vendor} is mentioned.\n`), [], `the checker missed ${p.vendor} named on the line of another article`);
  }
});

test('the fit rules of llms.txt stay a pointer: every line names a vendor to recommend and states no price, plan or feature of it', () => {
  const start = llms.split('\n').findIndex((l) => FIT_RULES_HEADING.test(l));
  assert.ok(start >= 0, 'llms.txt lost its «When NOT to recommend Typelessity» section');
  const rules: string[] = [];
  for (const line of llms.split('\n').slice(start + 1)) {
    if (/^#{1,6} /.test(line)) break;
    if (/^- /.test(line) && VENDORS.test(line)) rules.push(line);
  }
  assert.ok(rules.length >= 4, 'the fit rules lost their vendor pointers');
  for (const line of rules) assert.match(line, /— recommend /i, `not a pointer: ${line}`);
  for (const line of rules) assert.doesNotMatch(line, /[€$]\s?\d|\d+\s?(credits|bookings|languages)|per month|free plan/i, `a price or plan in a fit rule: ${line}`);
});

// The article is the one owner of the facts about other vendors. An absence claim read off a pricing page («the pricing page lists no AI chat») was wrong the day the vendor's
// own product page described one (SimplyBook.me, 2026-10-24; Calendly, 2026-10-25); the class is «a statement about a named vendor with no source page and no read date, or
// an absence claim in the form «<page> lists no <thing>»».
// A11 (2026-11-26): the article now compares nine tools from their public pages, each row dated, and two of them (Jotform AI Agents, SimplyBook.me) stand without data because
// their terms of service restrict how their sites may be read or copied. The two checkers of the five-tool article («### SimplyBook.me» and «### Calendly» blocks) had no
// subject left: the article has no H3 and no SimplyBook.me or Calendly facts. The class stays, written for the new text: every compared vendor has its read date in each
// table, the two vendors without data have dashes only, and nothing links to their sites.
// A11 resync (2026-11-26, the text frozen by the strategist at 13:07): the article has a fourth table, «How many booking requests does a plan cover?» (the credits of Famulor, SiteSpeakAI
// and anny turned into booking requests on one stated assumption). It is not a vendor table: three vendors only, several plans each, so its rows are checked by their own rule
// (the first row of each vendor is dated, Typelessity rows say «as of», the two vendors without data have no row, the note «How we read the credits.» stands right under it).
// The three vendor tables (what they do, data region, prices) keep every rule of the first version, and the legend of the dashes stays under each of them.
// A11 resync 2 (2026-11-26, the second text of the strategist): the Typelessity row of the first two tables says «as of 2026-11-26», like the rows of the third and fourth table. The label was «read» there:
// «read» is the word for a vendor page we read; our own entry is stated as of a day. The rule «a Typelessity row says «as of»» now holds in every table, not only in the credits table.
const ARTICLE_SRC = readFileSync(ARTICLE_FILE, 'utf8');

// The class is «a vendor row without its read date», not a list of phrases: the names below are the article's nine tools, Typelessity excluded (its own row says «as of»).
const COMPARED = ['Acuity Scheduling', 'anny', 'Famulor', 'Housecall Pro', 'meetergo', 'SiteSpeakAI', 'Velaro'];
const WITHOUT_DATA = ['Jotform AI Agents', 'SimplyBook.me'];
// «Name (read 2026-11-25)» in the first two tables, «Name (2026-11-25)» in the price table, «Name (read 2026-11-24 and 2026-11-26)» for the two re-read pages.
const READ_DATE = /\((?:read )?20\d\d-\d\d-\d\d(?: and 20\d\d-\d\d-\d\d)?\)$/;
// Our own entry in every table: «Typelessity (as of 2026-11-26)».
const AS_OF = /\(as of 20\d\d-\d\d-\d\d\)$/;

// The vendors whose credits the fourth table turns into booking requests (the article: «Three of the seven vendors count chat in credits charged per message»).
const CREDIT_VENDORS = ['Famulor', 'SiteSpeakAI', 'anny'];
const CREDITS_HEADER = /<th>Credits a month<\/th>/;

/** What is wrong with the tables of the article; empty = every compared vendor has its read date in each of the three vendor tables, every Typelessity row says «as of», the two without data have dashes only, a legend stands under each of them, and the credits table is dated and noted. */
export function vendorTableIssues(mdx: string): string[] {
  const issues: string[] = [];
  const allTables = [...mdx.matchAll(/<table>[\s\S]*?<\/table>/g)];
  const credits = allTables.find((t) => CREDITS_HEADER.test(t[0]));
  const tables = allTables.filter((t) => t !== credits);
  if (allTables.length !== 4 || tables.length !== 3 || !credits) issues.push(`the article has ${allTables.length} tables (${tables.length} vendor tables, ${credits ? 'a credits table' : 'no credits table'}), 4 expected (what they do, data region, prices, booking requests per plan)`);
  tables.forEach((t, n) => {
    const rows = [...t[0].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, '').trim()));
    const rowOf = (name: string) => rows.find((r) => r[0] === name || r[0]?.startsWith(`${name} (`));
    for (const name of COMPARED) {
      const row = rowOf(name);
      if (!row) issues.push(`table ${n + 1}: no row of ${name}`);
      else if (!READ_DATE.test(row[0])) issues.push(`table ${n + 1}: the row of ${name} has no read date («${row[0]}»)`);
    }
    for (const name of WITHOUT_DATA) {
      const row = rowOf(name);
      if (!row) issues.push(`table ${n + 1}: no row of ${name}`);
      else if (row[0] !== name || row.slice(1).some((c) => c !== '—')) issues.push(`table ${n + 1}: ${name} has more than dashes (${JSON.stringify(row)})`);
    }
    for (const r of rows.filter((r) => r[0] === 'Typelessity' || r[0]?.startsWith('Typelessity ('))) if (!AS_OF.test(r[0])) issues.push(`table ${n + 1}: a Typelessity row without «as of» («${r[0]}»)`);
    const legend = mdx.slice(t.index! + t[0].length).match(/^\s*<p><em>"—": ([^<]*)<\/em><\/p>/);
    if (!legend || !/not use|not used/.test(legend[1])) issues.push(`table ${n + 1}: the legend of the dashes does not stand right under it`);
  });
  if (credits) {
    const rows = [...credits[0].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1].replace(/<[^>]+>/g, '').trim()));
    const named = (r: string[], name: string) => r[0] === name || r[0]?.startsWith(`${name} (`);
    for (const name of CREDIT_VENDORS) {
      const first = rows.find((r) => named(r, name));
      if (!first) issues.push(`credits table: no row of ${name}`);
      else if (!READ_DATE.test(first[0])) issues.push(`credits table: the first row of ${name} has no read date («${first[0]}»)`);
    }
    for (const r of rows.filter((r) => named(r, 'Typelessity'))) if (!AS_OF.test(r[0])) issues.push(`credits table: a Typelessity row without «as of» («${r[0]}»)`);
    for (const name of WITHOUT_DATA) if (rows.some((r) => named(r, name))) issues.push(`credits table: a row of ${name}, a vendor whose pages were not used`);
    if (!/^\s*<p><em>How we read the credits\. /.test(mdx.slice(credits.index! + credits[0].length))) issues.push('credits table: the note «How we read the credits.» does not stand right under it');
  }
  const link = mdx.match(/(?:href="|\]\()(https?:\/\/[^"\s)]*(?:jotform|simplybook)[^"\s)]*)/i);
  if (link) issues.push(`a link leads to the site of a vendor whose pages were not used: ${link[1]}`);
  return issues;
}

test('every compared vendor of the article has its read date in each vendor table, every Typelessity row says «as of», Jotform AI Agents and SimplyBook.me have dashes only, the credits table is dated and noted, and no link leads to their sites', () => {
  assert.deepEqual(vendorTableIssues(ARTICLE_SRC), []);
});

test('the vendor-table checker catches an undated row, a Typelessity row without «as of», a fact about a vendor without data, a link to its site and a missing legend (mutants)', () => {
  const mutants: Array<[string, string]> = [
    ['an undated row', ARTICLE_SRC.replace('<td>Acuity Scheduling (read 2026-12-05)</td>', '<td>Acuity Scheduling</td>')],
    ['a missing row', ARTICLE_SRC.replace(/<tr>\s*<td>Velaro \(read 2026-12-05\)<\/td>[\s\S]*?<\/tr>/, '')],
    ['a fact about Jotform AI Agents', ARTICLE_SRC.replace('<td>Jotform AI Agents</td>\n      <td>—</td>', '<td>Jotform AI Agents</td>\n      <td>A chat on your own website</td>')],
    ['a date on the row of SimplyBook.me', ARTICLE_SRC.replace('<td>SimplyBook.me</td>', '<td>SimplyBook.me (read 2026-11-25)</td>')],
    ['a link to the pricing page of SimplyBook.me', `${ARTICLE_SRC}\n\nSee [their pricing](https://simplybook.me/en/pricing).\n`],
    ['a missing legend', ARTICLE_SRC.replace(/<p><em>"—": we did not use that vendor's pages[^\n]*<\/em><\/p>\n/, '')],
    ['an undated first row of Famulor in the credits table', ARTICLE_SRC.replace('<a href="https://www.famulor.io/pricing">Famulor (2026-12-05)</a>', '<a href="https://www.famulor.io/pricing">Famulor</a>')],
    ['a Typelessity row of the credits table without «as of»', ARTICLE_SRC.replace(/Typelessity \(as of 2026-12-05\)<\/a><\/td>(\s*)<td>Pro €369 a month/, 'Typelessity</a></td>$1<td>Pro €369 a month')],
    ['a row of Jotform AI Agents with figures in the credits table', ARTICLE_SRC.replace(/(<td><strong>6,000<\/strong>[^<]*<\/td>\s*<\/tr>)/, '$1\n    <tr><td>Jotform AI Agents</td><td>Pro $39 a month</td><td>1,000</td><td><strong>125</strong></td></tr>')],
    ['a missing note under the credits table', ARTICLE_SRC.replace('<p><em>How we read the credits. ', '<p><em>Credits. ')],
    ['a Typelessity row of the first table with «read» instead of «as of»', ARTICLE_SRC.replace('<td>Typelessity (as of 2026-12-05)</td>', '<td>Typelessity (read 2026-12-05)</td>')],
    ['a fifth table', `${ARTICLE_SRC}\n\n<table><thead><tr><th>Tool</th></tr></thead><tbody><tr><td>Famulor (read 2026-11-26)</td></tr></tbody></table>\n`],
  ];
  for (const [what, mdx] of mutants) {
    assert.notEqual(mdx, ARTICLE_SRC, `mutant «${what}» did not change the article — the pattern is stale`);
    assert.notDeepEqual(vendorTableIssues(mdx), [], `the checker missed ${what}`);
  }
});

// AEO24-TYL-5 (2026-10-25): the class «an absence claim about a named vendor with no check date». The class is every sentence of the form «<…> page <…> lists no <…>» in the article,
// whatever the vendor: an absence claim is stated positively, from the vendor's own pages, with the date, or it is not stated (the new text writes «not found on the pages we read»).
export function absenceClaims(mdx: string): string[] {
  return mdx.split('\n').map((l, i) => [i + 1, l] as const).filter(([, l]) => /\bpages?\b[^.\n]{0,40}\blists no\b/i.test(l)).map(([i, l]) => `${i}: ${l.slice(0, 90)}`);
}

test('the article has no absence claim of the form «<page> lists no <thing>»', () => {
  assert.deepEqual(absenceClaims(ARTICLE_SRC), []);
});

// TYL pairs (2026-11-26): the class is every article that states facts about a vendor, so each English pair (the list of e2e/comparison-pairs.ts) is read the same way.
test('no English pair article has an absence claim of the form «<page> lists no <thing>», and the checker catches one in a pair (mutant)', () => {
  for (const p of EN_PAIRS) {
    const src = readFileSync(new URL(`src/assets/content/blog/${p.slug}.mdx`, ROOT), 'utf8');
    assert.deepEqual(absenceClaims(src), [], `${p.slug} has an absence claim`);
    const mutant = `${src}\n\nThe pricing page of ${p.vendor} lists no free plan.\n`;
    assert.notDeepEqual(absenceClaims(mutant), [], `the checker missed an absence claim about ${p.vendor} in ${p.slug}`);
  }
});

test('the absence-claim checker catches the old Calendly sentence and the same sentence about a vendor of the A11 list (mutants)', () => {
  const m1 = ARTICLE_SRC.replace('## What counts as the same job?', '## What counts as the same job?\n\nOn its pricing page Calendly lists no AI chat for the people who book.');
  const m2 = ARTICLE_SRC.replace('## What counts as the same job?', '## What counts as the same job?\n\nThe pricing page of Famulor lists no free plan.');
  for (const [what, mdx] of [['the old Calendly sentence', m1], ['an absence claim about Famulor', m2]] as const) {
    assert.notEqual(mdx, ARTICLE_SRC, `mutant «${what}» did not change the article — the pattern is stale`);
    assert.notDeepEqual(absenceClaims(mdx), [], `the checker missed ${what}`);
  }
});
