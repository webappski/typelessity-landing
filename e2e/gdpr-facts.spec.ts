import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';

// L7 seam guard (R67 п.3): what /gdpr, /for-ai-agents and /about say about data, models and languages is READ from the other
// side of the seam, not typed here:
//   - the code of the product (~/Projects/typelessity, or TY_PRODUCT_ROOT): the hours an abandoned conversation lives, the
//     years the consent record lives, the region, the model names, the languages, the enrichment timeout, the browser storage;
//   - the DPA the portal publishes (~/Projects/webappka/public/assets/legal/dpa-typelessity.md, or TY_PORTAL_ROOT): the four
//     processors, their country and the basis for each transfer (Appendix B).
// They are compared with the built pages dist/typelessity-landing/browser/{gdpr,for-ai-agents,about}/index.html.
// A missing source FAILS with a text, it never skips (FL-26): a cloud session with no clone has a red run, by design.
// Run `npm run build` first. LANDING_DIST points at another copy of dist (the mutation run). Design: L7/card.md D13.
// LANDING_SRC points the two OpenAI guards below at another copy of src/ (the mutation run puts one defect back into a copy; the tree is not touched).

const PRODUCT_ROOT = process.env['TY_PRODUCT_ROOT'] ?? join(homedir(), 'Projects', 'typelessity');
const PORTAL_ROOT = process.env['TY_PORTAL_ROOT'] ?? join(homedir(), 'Projects', 'webappka');
const DIST = process.env['LANDING_DIST'] ?? join(process.cwd(), 'dist', 'typelessity-landing', 'browser');
const SRC = process.env['LANDING_SRC'] ?? join(process.cwd(), 'src');

function source(root: string, rel: string, what: string): string {
  const file = join(root, rel);
  assert.ok(existsSync(file), `нет исходника ${what}: ${file}; задай TY_PRODUCT_ROOT / TY_PORTAL_ROOT или клонируй репозиторий`);
  return readFileSync(file, 'utf8');
}
const product = (rel: string) => source(PRODUCT_ROOT, rel, 'продукта');
const dpa = () => source(PORTAL_ROOT, 'public/assets/legal/dpa-typelessity.md', 'DPA портала');

const decode = (s: string) =>
  s.replace(/&#38;|&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&#8217;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#8209;/g, '-');

function html(rel: string): string {
  const file = join(DIST, rel);
  assert.ok(existsSync(file), `${file} missing — run \`npm run build\` before this check`);
  return readFileSync(file, 'utf8');
}
const plain = (s: string) => decode(s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const mainOf = (rel: string) => plain(html(rel).match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? '');
const gdpr = () => mainOf('gdpr/index.html');
const agents = () => mainOf('for-ai-agents/index.html');
const about = () => mainOf('about/index.html');

/** a constant of the product: `export const NAME = <expr>` as a number (`365 * 3` is evaluated) */
function numberConst(src: string, name: string): number {
  const m = src.match(new RegExp(`export const ${name}\\s*(?::[^=]+)?=\\s*([^;]+);`));
  assert.ok(m, `the product has no constant ${name} — it changed its file, fix this guard`);
  const expr = m![1]!.trim();
  assert.match(expr, /^[\d\s*+()]+$/, `${name} is not plain arithmetic: ${expr}`);
  return Function(`return (${expr})`)() as number;
}

const constants = () => product('packages/shared/src/utils/constants.ts');

test('the hours before an abandoned conversation is gone: the product’s stale hours plus the nightly job', () => {
  const stale = numberConst(constants(), 'STALE_SESSION_HOURS');
  const cron = JSON.parse(product('packages/api/vercel.json')) as { crons: { path: string; schedule: string }[] };
  const job = cron.crons.find((c) => c.path.includes('cleanup-sessions'));
  assert.ok(job, 'the product has no cleanup-sessions cron — the retention sentence of /gdpr has no source');
  assert.match(job!.schedule, /^\d+ \d+ \* \* \*$/, `the cleanup job is not daily (${job!.schedule}): re-derive the worst case`);
  const worst = stale + 24;
  assert.ok(gdpr().includes(`deleted within ${worst} hours of the visitor’s last message`), `/gdpr does not say «deleted within ${worst} hours of the visitor’s last message»`);
});

test('the consent record lives the product’s CONSENT_RETENTION_DAYS and /gdpr names what it holds', () => {
  const days = numberConst(constants(), 'CONSENT_RETENTION_DAYS');
  assert.equal(days % 365, 0, `CONSENT_RETENTION_DAYS ${days} is not whole years: /gdpr says «N years»`);
  const years = days / 365;
  const text = gdpr();
  assert.ok(text.includes(`is kept for ${years} years`), `/gdpr does not say the consent record is kept for ${years} years`);
  // the columns of the consent table (schema.ts, user_consents): the page names IP address and user agent while the table holds them
  const schema = product('packages/api/src/db/schema.ts');
  const table = schema.slice(schema.indexOf("pgTable('user_consents'"));
  assert.match(table.slice(0, 1400), /clientIp: inet\('client_ip'\)/, 'user_consents lost client_ip: /gdpr must stop naming the IP address');
  assert.match(table.slice(0, 1400), /userAgent: text\('user_agent'\)/, 'user_consents lost user_agent: /gdpr must stop naming the user agent');
  assert.ok(/IP address/.test(text) && /user agent/.test(text), '/gdpr does not name the IP address and the user agent of the consent record');
});

test('the region on /gdpr is the one the product deploys to', () => {
  const vercel = JSON.parse(product('packages/api/vercel.json')) as { regions: string[] };
  assert.deepEqual(vercel.regions, ['fra1'], 'the product deploys to another region: the sentence «EU (Frankfurt)» on /gdpr must be re-derived');
  assert.ok(gdpr().includes('EU (Frankfurt)'), '/gdpr does not say EU (Frankfurt)');
});

test('the four processors, their country and the basis of each transfer are the ones in Appendix B of the DPA', () => {
  const text = dpa();
  const appB = text.slice(text.indexOf('Appendix B'));
  const rows = appB.split('\n').filter((l) => /^\| \*\*(Vercel|Supabase|OpenAI|Plus Five)/.test(l));
  assert.equal(rows.length, 4, `Appendix B holds ${rows.length} rows for the four processors: the table on /gdpr has four`);
  const page = gdpr();
  // TY-DPA-OPENAI-BASIS (09.12): the DPA no longer says «2021 SCCs» for OpenAI (webappka caef77eb): the transfer to the United States is made by OpenAI Ireland Ltd
  // under OpenAI's own addendum. The basis the page prints is READ from that row of Appendix B (the words between the link «[OpenAI DPA](…)» and «, for OpenAI Ireland Ltd»),
  // not typed here (R67 п.3): if the DPA changes the words again, this goes red first.
  const openaiRow = rows.find((r) => /^\| \*\*OpenAI/.test(r)) ?? '';
  const openaiBasis = openaiRow.match(/\[OpenAI DPA\]\([^)]*\) — (.+?), for OpenAI Ireland Ltd/)?.[1] ?? '';
  assert.ok(/Standard Contractual Clauses/.test(openaiBasis) && /adequacy decision/.test(openaiBasis), `the DPA row of OpenAI no longer names «Standard Contractual Clauses or an EU adequacy decision» of OpenAI's own addendum (read: «${openaiBasis}»): re-derive the wording of the landing`);
  const want: Array<[string, string, string]> = [
    ['Vercel Inc.', 'EU (Frankfurt)', '2021 Standard Contractual Clauses in the Vercel DPA'],
    ['Supabase Pte. Ltd', 'EU (AWS, Ireland)', '2021 Standard Contractual Clauses in the Supabase DPA'],
    ['OpenAI Ireland Ltd', 'United States', `${openaiBasis}, in the OpenAI DPA`],
    ['Plus Five Five, Inc. (Resend)', 'United States', 'EU–US Data Privacy Framework and the 2021 Standard Contractual Clauses'],
  ];
  for (const [who, where, basis] of want) {
    assert.ok(page.includes(who) && page.includes(where) && page.includes(basis), `/gdpr does not carry the row ${who} · ${where} · ${basis}`);
  }
  const grep = (needle: RegExp) => rows.filter((r) => needle.test(r)).length;
  assert.equal(grep(/\*\*Vercel Inc\.\*\*.*2021 SCCs/), 1, 'the DPA row of Vercel no longer rests on the 2021 SCCs');
  assert.equal(grep(/\*\*Supabase Pte\. Ltd\*\*.*2021 SCCs/), 1, 'the DPA row of Supabase no longer rests on the 2021 SCCs');
  assert.equal(grep(/\*\*OpenAI Ireland Ltd\*\*.*Standard Contractual Clauses or an EU adequacy decision/), 1, 'the DPA row of OpenAI no longer rests on OpenAI\'s addendum, Standard Contractual Clauses or an EU adequacy decision');
  assert.equal(grep(/Plus Five Five.*Data Privacy Framework.*2021 SCCs/), 1, 'the DPA row of Resend no longer rests on the EU–US Data Privacy Framework and the SCCs');
});

test('every sentence and every table row of /gdpr that names Resend names the Data Privacy Framework too', () => {
  const body = html('gdpr/index.html').match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? '';
  const rows = [...body.matchAll(/<tr\b[\s\S]*?<\/tr>/g)].map((m) => plain(m[0]));
  const rest = plain(body.replace(/<table\b[\s\S]*?<\/table>/g, ' '));
  const sentences = rest.split(/(?<=[.!?])\s+/);
  const named = [...rows, ...sentences].filter((x) => /Resend/.test(x));
  assert.ok(named.length >= 2, 'Resend is no longer named on /gdpr (capsule and table row): re-derive this guard');
  const bad = named.filter((x) => !/Data Privacy Framework/.test(x));
  assert.deepEqual(bad, [], 'a sentence names Resend without the Data Privacy Framework (the DPA: DPF and SCCs)');
});

// Q1208-6 (founder 09.12, «А: все четыре сейчас»): the transfer basis of Resend is read from the DPA, and every clause of the other
// surfaces that names Resend together with a basis names the same two: the Data Privacy Framework and the 2021 SCCs. /gdpr and the
// ten-tool article already say so (guards above and in enterprise-claims); here the llms files, the home page, /faq and /legal/security.
// A clause is a piece of text up to «.» or «;» (or a line end); a surface that no longer gives Resend a basis fails, so the guard cannot go blind.
test('the llms files, the home page, /faq and /legal/security: every clause that gives Resend a transfer basis names the DPF as the DPA row of Resend does', () => {
  const text = dpa();
  const row = text.slice(text.indexOf('Appendix B')).split('\n').find((l) => /^\| \*\*Plus Five/.test(l)) ?? '';
  assert.ok(/Data Privacy Framework/.test(row) && /2021 SCCs/.test(row), 'the DPA row of Resend no longer rests on the EU–US Data Privacy Framework and the 2021 SCCs: re-derive the wording of these surfaces');
  const read = (file: string) => decode(readFileSync(join(DIST, file), 'utf8'));
  const surfaces: Array<[string, string]> = [
    ['llms.txt', read('llms.txt')],
    ['llms-full.txt', read('llms-full.txt')],
    ['index.html', mainOf('index.html')],
    ['faq/index.html', mainOf('faq/index.html')],
    ['legal/security/index.html', mainOf('legal/security/index.html')],
  ];
  const failures: string[] = [];
  for (const [file, body] of surfaces) {
    const clauses = body.split(/(?<=[.;])\s+|\n+/).filter((c) => /Resend/.test(c) && /SCC|Standard Contractual/.test(c));
    if (clauses.length === 0) failures.push(`Resend is no longer given a basis in ${file}: re-derive this guard`);
    for (const c of clauses) if (!/Data Privacy Framework/.test(c)) failures.push(`${file} names Resend without the Data Privacy Framework: «${c.trim().slice(0, 140)}»`);
  }
  assert.deepEqual(failures, [], 'a surface gives Resend a basis without the Data Privacy Framework (the DPA row of Resend: DPF and the 2021 SCCs)');
});

// TY-DPA-OPENAI-BASIS K3 (founder 10.12, «А»): the same guard for OpenAI (the mirror of the Resend guard above, 3e34aa1). The basis of OpenAI's transfer to the United States is OpenAI's own
// data processing addendum, «Standard Contractual Clauses or an EU adequacy decision» (the DPA row of OpenAI, Appendix B, read below: a seam, R67 п.3), never «the 2021 SCCs» alone: every clause of
// every surface that names OpenAI together with an SCC term names the adequacy decision too. A surface is the <main> of every built page, every llms*.txt, the article sources (EN and PL), the
// translation maps and the content files. A clause is a piece of text up to «.» or «;» (or a line end; a table row ends a clause too; a no-break space is a space). A surface that no longer gives OpenAI a basis fails with
// «re-derive», so the guard cannot go blind (a clause that lost its SCC term would otherwise drop out of the scan unseen).
//
// The one exception, FL-1209-24, is narrow and explicit: the Polish article typelessity-vs-sitespeakai (its source and the page built from it) says of the vendor SiteSpeakAI, in the sentence
// «mechanizm: standardowe klauzule umowne u OpenAI, Anthropic i xAI, EU-US Data Privacy Framework u Google», which sub-processors the vendor's Trust Center names (https://sitespeak.ai/trust,
// «Last updated: June 3, 2026») and on what basis the vendor transfers to them: a fact of the vendor, not the basis of Typelessity. It is the clause that carries the anchor «u OpenAI, Anthropic i xAI»
// and names neither Typelessity, nor Resend, nor «nasz…» (our): the exception does not absorb a sentence about our own transfers, wherever it stands in that file.
const SCC_TERM = (clause: string): boolean => /\bSCCs?\b/.test(clause) || /Standard Contractual|standardow\p{L}*\s+klauzul/iu.test(clause);
const ADEQUACY = /adequacy decision|decyzj\p{L}*[^.;]{0,30}adekwatno/iu;
const clausesOf = (body: string): string[] => body.replace(/\u00a0|&nbsp;/g, ' ').split(/(?<=[.;])\s+|\n+/);
const SUPPLIER_FACT_FILES = new Set(['src/assets/content/blog/pl/typelessity-vs-sitespeakai.mdx', 'dist/pl/blog/typelessity-vs-sitespeakai/index.html']);
const SUPPLIER_FACT_ANCHOR = 'u OpenAI, Anthropic i xAI';
const isSupplierFact = (surface: string, clause: string): boolean => SUPPLIER_FACT_FILES.has(surface) && clause.includes(SUPPLIER_FACT_ANCHOR) && !/Typelessity|Resend|nasz/i.test(clause);

function filesBelow(dir: string, keep: (path: string) => boolean): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSyncSafe(d)) {
      const p = join(d, e);
      if (isDir(p)) walk(p);
      else if (keep(p)) out.push(p);
    }
  };
  walk(dir);
  return out;
}

/** [name, text] of every surface that can state a transfer basis; the name is `dist/<path in the build>` or `src/<path in src>` */
function transferSurfaces(): Array<[string, string]> {
  assert.ok(existsSync(DIST), `${DIST} missing — run \`npm run build\` before this check`);
  assert.ok(existsSync(SRC), `${SRC} missing`);
  const out: Array<[string, string]> = [];
  for (const p of filesBelow(DIST, (f) => f.endsWith('index.html'))) {
    // the rows of a table are separate lines on screen (WHATWG innerText): without the boundary the basis cell of one processor runs into the next row
    out.push([`dist/${relative(DIST, p)}`, plain((readFileSync(p, 'utf8').match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? '').replace(/<\/tr>/gi, ' . '))]);
  }
  for (const f of readdirSyncSafe(DIST).filter((n) => /^llms.*\.txt$/.test(n))) out.push([`dist/${f}`, decode(readFileSync(join(DIST, f), 'utf8'))]);
  const sources = filesBelow(SRC, (f) => !f.endsWith('.spec.ts') && (/\/assets\/content\/blog\/.*\.mdx$/.test(f) || /\/i18n\/translations\.[a-z]+\.ts$/.test(f) || /\.content(\.[a-z]+)?\.ts$/.test(f)));
  for (const p of sources) out.push([`src/${relative(SRC, p)}`, decode(readFileSync(p, 'utf8'))]);
  return out;
}

const ARTICLES_EN = ['best-ai-booking-widgets-2026', 'best-ai-booking-transfer-services-2026', 'designing-for-ai-agents', 'typelessity-vs-acuity-scheduling', 'typelessity-vs-anny', 'typelessity-vs-famulor', 'typelessity-vs-housecall-pro', 'typelessity-vs-meetergo-mira', 'typelessity-vs-sitespeakai', 'typelessity-vs-velaro'];
const ARTICLES_PL = ARTICLES_EN.filter((s) => s !== 'best-ai-booking-transfer-services-2026' && s !== 'designing-for-ai-agents');
/** the surfaces that give OpenAI a basis on 10.12: each must still do it, or this guard has gone blind */
const GIVE_OPENAI_A_BASIS = [
  'dist/index.html', 'dist/faq/index.html', 'dist/gdpr/index.html', 'dist/for-ai-agents/index.html', 'dist/legal/security/index.html', 'dist/for-web-developers/index.html',
  'dist/pl/index.html', 'dist/pl/dla-tworcow-stron/index.html', 'dist/llms.txt', 'dist/llms-full.txt',
  'src/app/i18n/translations.pl.ts', 'src/app/pages/faq/faq.content.ts', 'src/app/pages/gdpr/gdpr.content.ts', 'src/app/pages/home/home.content.ts',
  ...ARTICLES_EN.flatMap((s) => [`dist/blog/${s}/index.html`, `src/assets/content/blog/${s}.mdx`]),
  ...ARTICLES_PL.flatMap((s) => [`dist/pl/blog/${s}/index.html`, `src/assets/content/blog/pl/${s}.mdx`]),
];

test('every clause of every surface that names OpenAI with an SCC term names the adequacy decision too, as the DPA row of OpenAI does: the pages, the llms files, the articles, the translations', () => {
  const text = dpa();
  const row = text.slice(text.indexOf('Appendix B')).split('\n').find((l) => /^\| \*\*OpenAI/.test(l)) ?? '';
  assert.ok(/Standard Contractual Clauses/.test(row) && /adequacy decision/.test(row), 'the DPA row of OpenAI no longer rests on «Standard Contractual Clauses or an EU adequacy decision»: re-derive the wording of these surfaces and this guard');
  const given = new Map<string, number>();
  const failures: string[] = [];
  for (const [surface, body] of transferSurfaces()) {
    for (const clause of clausesOf(body).filter((c) => /OpenAI/.test(c) && SCC_TERM(c))) {
      given.set(surface, (given.get(surface) ?? 0) + 1);
      if (ADEQUACY.test(clause) || isSupplierFact(surface, clause)) continue;
      failures.push(`${surface} names OpenAI with an SCC term and not the adequacy decision: «${clause.trim().slice(0, 140)}»`);
    }
  }
  for (const surface of GIVE_OPENAI_A_BASIS) if (!given.has(surface)) failures.push(`OpenAI is no longer given a basis in ${surface}: re-derive this guard`);
  assert.deepEqual(failures, [], 'a surface gives OpenAI an SCC basis without the adequacy decision (the DPA row of OpenAI: Standard Contractual Clauses or an EU adequacy decision)');
});

// Second guard of the same change (the lawyer's condition M1, ad-law-review-dpa-openai-delta.md, 09.12): no page, article or file ties the basis of OpenAI's transfer to «Appendix B of the Typelessity DPA»
// («Appendix B», «załącznik B»). The Appendix B on webappski.com is still the one of 2026-09-25, which names «2021 SCCs in the OpenAI DPA», so such a clause would say that our DPA says what it does not say yet;
// the basis is attributed to its source, section 4.1 of OpenAI's data processing addendum. Surfaces and clauses are those of the guard above; a clause that names OpenAI, a basis word and the Appendix fails.
// REMOVE THIS GUARD when webappski.com serves the DPA of 2026-12-09 (the lawyer's condition): `curl -sL https://webappski.com/assets/legal/dpa-typelessity.md | grep -c 'Document version:\*\* 2026-12-09'` is 1 and the
// «OpenAI Ireland Ltd» row of its Appendix B carries «Standard Contractual Clauses or an EU adequacy decision»; the attribution is then true and may come back.
const APPENDIX_B = /Appendix B|załącznik\p{L}*\s+B\b/iu;
const BASIS_WORD = (clause: string): boolean => SCC_TERM(clause) || ADEQUACY.test(clause) || /data processing addendum|dodat\p{L}*\s+OpenAI|\bbasis\b|podstaw\p{L}*/iu.test(clause);

test('no page, article or file ties the transfer basis of OpenAI to «Appendix B of the Typelessity DPA» (the DPA of 2026-12-09 is not on webappski.com yet)', () => {
  const failures: string[] = [];
  for (const [surface, body] of transferSurfaces()) {
    for (const clause of clausesOf(body).filter((c) => /OpenAI/.test(c) && BASIS_WORD(c) && APPENDIX_B.test(c))) {
      failures.push(`${surface} ties the basis of OpenAI to the Appendix B of the DPA: «${clause.trim().slice(0, 140)}»`);
    }
  }
  assert.deepEqual(failures, [], 'a surface attributes the basis of OpenAI to Appendix B of the Typelessity DPA, which on webappski.com still says «2021 SCCs in the OpenAI DPA» (say «as section 4.1 of OpenAI’s data processing addendum states it», or nothing)');
});

test('OpenAI’s 30 days come from the DPA, and the page does not promise to shorten them', () => {
  const t = dpa();
  assert.match(t, /\*\*up to 30 days\*\*/, 'the DPA no longer says «up to 30 days» of abuse-monitoring retention');
  const page = gdpr();
  assert.ok(page.includes('up to 30 days'), '/gdpr does not say «up to 30 days»');
  assert.ok(page.includes('We cannot shorten the 30 days'), '/gdpr lost «We cannot shorten the 30 days»');
});

test('the widget stores in the browser only what /gdpr says: local storage and session storage, no cookie, no indexedDB', () => {
  const widget = join(PRODUCT_ROOT, 'packages/widget/src');
  assert.ok(existsSync(widget), `нет исходника продукта: ${widget}`);
  const used = (what: string): number => {
    // all .ts files of the widget except the specs; a grep without a shell
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSyncSafe(dir)) {
        const p = join(dir, e);
        if (isDir(p)) walk(p);
        else if (p.endsWith('.ts') && !/\.(spec|test)\.ts$/.test(p)) out.push(readFileSync(p, 'utf8'));
      }
    };
    walk(widget);
    return out.filter((s) => new RegExp(what).test(s)).length;
  };
  assert.equal(used('document\\.cookie'), 0, 'the widget now writes cookies: /gdpr says it sets no advertising or cross-site storage — re-derive');
  assert.equal(used('indexedDB'), 0, 'the widget now uses indexedDB: /gdpr names local and session storage only');
  assert.ok(used('localStorage') > 0 && used('sessionStorage') > 0, 'the widget no longer uses both storages');
  const page = gdpr();
  assert.ok(page.includes('(local storage)') && page.includes('(session storage'), '/gdpr does not name local storage and session storage');
});

function readdirSyncSafe(dir: string): string[] { try { return readdirSync(dir); } catch { return []; } }
function isDir(p: string): boolean { try { return statSync(p).isDirectory(); } catch { return false; } }

// LG-1 (legal 27.10; was L14, legal L-1, founder variant B, 21.10): since 85c8cbb the widget takes its typefaces from its own origin, and that widget is on the
// CDN since 26.10 (typelessity-widget.vercel.app/widget.js, last-modified 26.10 07:45 GMT, asks neither fonts.googleapis.com nor fonts.gstatic.com). So /gdpr no
// longer says that the widget asks Google before the consent question, and it names Google nowhere while the address lookup (Places) is off. The fact is READ
// from the widget code, comments left out: if the widget asks a Google Fonts host again, this goes red first, and /gdpr, /install and llms-full.txt say so again
// (the sentence of variant B: git show c51f1f2:src/app/pages/gdpr/gdpr.content.ts) before that widget is released.
function widgetFilesAsking(host: RegExp): string[] {
  const root = join(PRODUCT_ROOT, 'packages/widget/src');
  assert.ok(existsSync(root), `нет исходника продукта: ${root}`);
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSyncSafe(dir)) {
      const p = join(dir, e);
      if (isDir(p)) walk(p);
      else if (p.endsWith('.ts') && !/\.(spec|test)\.ts$/.test(p)) {
        const code = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        if (host.test(code)) out.push(p);
      }
    }
  };
  walk(root);
  return out;
}

// TYL-GOOGLE-TEXTS (10.12.2026): Google is the provider of conversation and speech planned from 28.12.2026 (Vertex AI). These sentences and table cells are the
// only places of /gdpr that may say «Google»: each must be there, and with them cut out the page names Google nowhere (a Fonts or Places sentence stays red).
const GOOGLE_ABOUT_THE_PROVIDER = [
  'from the switch, Google Cloud processes it in the European Union through Vertex AI, and Google’s terms also allow processing in other countries.',
  'Google may keep what it receives, the voice audio included, in its cache for up to 24 hours, and may keep a request its automated safety checks flag, the audio included, for up to 90 days to check for abuse.',
  'Understanding the conversation and speech-to-text: OpenAI until the switch planned for 28 December 2026, Google from the switch',
  'OpenAI Ireland Ltd / Google Cloud Poland Sp. z o.o. (Vertex AI)',
  'United States (OpenAI); EU (Google, whose terms also allow other countries)',
  'Google: no transfer between Webappski and Google Cloud Poland (both in the EU); Google’s own transfers rest on the EU–US Data Privacy Framework for the United States and the 2021 Standard Contractual Clauses for other countries',
  'the AI Provider Addendum adds Google Cloud Poland to it.',
  'from the switch, Google may keep it in its cache for up to 24 hours, or for up to 90 days if its automated safety checks flag the request.',
  'from the switch, Google may keep what it receives, the voice audio included, in its cache for up to 24 hours, and may keep a request its automated safety checks flag, the audio included, for up to 90 days to check for abuse, and authorised Google staff may look at that request.',
  'From the switch planned for 28 December 2026, Google may keep what it receives in its cache for up to 24 hours, and a request its automated safety checks flag for up to 90 days; Google lets a customer turn its cache off, and we have not.',
  'Google does not train its models on what it receives without the customer’s permission, and Webappski gives none; from the switch planned for 28 December 2026, Google may keep what it receives in its cache for up to 24 hours, and a request its automated safety checks flag for up to 90 days.',
];

test('/gdpr names Google only as the provider from the switch: the widget code asks no Google Fonts host and the address lookup is off', () => {
  assert.match(constants(), /export const ADDRESS_LOOKUP_ENABLED: boolean = false;/, 'the address lookup is on: /gdpr must then name Google as a processor (DPA Appendix B, the Places row)');
  assert.deepEqual(widgetFilesAsking(/fonts\.(googleapis|gstatic)\.com/), [], 'the widget code asks Google Fonts again: /gdpr, /install and llms-full.txt must say so before that widget is released (legal L-1, variant B)');
  let rest = gdpr();
  for (const sentence of GOOGLE_ABOUT_THE_PROVIDER) {
    assert.ok(rest.includes(sentence), `/gdpr lacks «${sentence}»`);
    rest = rest.split(sentence).join(' ');
  }
  assert.doesNotMatch(rest, /Google/, '/gdpr names Google outside the sentences about the provider from the switch, and the widget asks no Google host and the address lookup is off (LG-1)');
});

test('/for-ai-agents prints the model, the transcription model, the timeout and the languages of the product', () => {
  const c = constants();
  const model = c.match(/DEFAULT_MODEL:\s*'([^']+)'/)?.[1];
  assert.ok(model, 'the product has no DEFAULT_MODEL');
  const page = agents();
  assert.ok(page.includes(`extraction_model: OpenAI (currently ${model})`), `/for-ai-agents does not say «OpenAI (currently ${model})»`);
  const transcribe = product('packages/api/src/lib/model-usage.ts').match(/TRANSCRIPTION_MODEL\s*=\s*'([^']+)'/)?.[1];
  assert.ok(transcribe, 'the product has no TRANSCRIPTION_MODEL');
  assert.ok(page.includes(`voice_input: OpenAI ${transcribe}`), `/for-ai-agents does not say «voice_input: OpenAI ${transcribe}»`);
  const timeout = numberConst(product('packages/shared/src/types/enrichment.ts'), 'DEFAULT_ENRICHMENT_TIMEOUT_MS');
  assert.ok(page.includes(`enrichment_timeout_ms: ${timeout} by default`), `/for-ai-agents does not say the enrichment timeout is ${timeout}`);
  // equality of the sets of codes, not a count: «25+ … ar, zh» would have the right count of 25 plus a few that are not in the code
  const types = product('packages/shared/src/i18n/types.ts');
  const block = types.slice(types.indexOf('export const SUPPORTED_LOCALES'));
  const codes = [...block.slice(0, block.indexOf('] as const')).matchAll(/^\s*'([a-z]{2})',/gm)].map((m) => m[1]!);
  assert.equal(codes.length, 25, `the product now has ${codes.length} languages: the sites say 25 (LANDING_LANGUAGES, K1) — re-derive`);
  const line = page.match(/languages_supported: 25 \(([^)]*)\)/)?.[1];
  assert.ok(line, '/for-ai-agents has no «languages_supported: 25 (…)»');
  const listed = line!.split(',').map((x) => x.trim()).filter(Boolean);
  assert.deepEqual([...listed].sort(), [...codes].sort(), '/for-ai-agents lists other language codes than SUPPORTED_LOCALES');
  assert.ok(page.includes('reply_language: set per business, not detected'), '/for-ai-agents does not say the reply language is set per business and not detected');
});

test('/for-ai-agents keeps its honesty about the /agent endpoint (FL-32): not built, no release date', () => {
  const page = agents();
  assert.ok(/not built/i.test(page), '/for-ai-agents no longer says the endpoint is not built');
  assert.ok(/no release date/i.test(page), '/for-ai-agents no longer says there is no release date');
});

test('/gdpr, /about and /for-ai-agents: no promise of «no cookies», no «nothing … before», no language detected by the AI', () => {
  const BANNED = /no cookies|sets no cookies|nothing[^.]{0,40}before|(extracts|detects)[^.]{0,60}\bthe language\b/i;
  for (const [name, text] of [['/gdpr', gdpr()], ['/about', about()], ['/for-ai-agents', agents()]] as const) {
    assert.doesNotMatch(text, BANNED, `${name} says a thing no code backs`);
  }
});

test('/gdpr names the people it refers to: the DPA and the notice for visitors, by their exact addresses', () => {
  const body = html('gdpr/index.html').match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? '';
  for (const href of ['https://webappski.com/en/legal/dpa-typelessity', 'https://webappski.com/en/legal/privacy-typelessity']) {
    assert.ok(body.includes(`href="${href}"`), `/gdpr does not link ${href}`);
  }
  const t = plain(body);
  assert.ok(t.includes('is not for health data'), '/gdpr lost «not for health data»');
  assert.ok(t.includes('Five checks for any AI booking widget'), '/gdpr lost «Five checks for any AI booking widget»');
  assert.ok(t.includes('It is not legal advice'), '/gdpr lost «It is not legal advice»');
});
