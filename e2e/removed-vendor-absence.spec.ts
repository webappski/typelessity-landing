import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// Vendor B (decision of 27.11): the vendor is not part of this release, and its name is in no byte of the build, in no article, in no llms file and in no file name.
// This is a guard of ABSENCE, the same kind as no-industries-guard.spec.ts: a name put back (an article, a table row, a link, a slug, a line of llms.txt) is red here, in
// the sources before a build and in the built bytes after it.
// The needle is the four spellings the removal was checked with, built by concatenation: this file does not hold the name either, so the repository-wide search for
// it finds nothing in a spec, in a comment or in a test title.
// Reads the build (run `npm run build` first). LANDING_DIST points at another copy of dist/typelessity-landing/browser and LANDING_ROOT at another copy of the tree that holds
// src/ and public/ (the mutation run feeds both a spoiled copy; without them the real ones are read).

const REPO = new URL('..', import.meta.url).pathname;
const ROOT = process.env['LANDING_ROOT'] ?? REPO;
const BROWSER = process.env['LANDING_DIST'] ?? join(REPO, 'dist', 'typelessity-landing', 'browser');

const NEEDLES: readonly string[] = [
  ['book', 'ivy'].join(''),
  ['book', 'ivy'].join(' '),
  ['re', 'thought'].join('-'),
  ['geri', 'cke'].join(''),
];
const NEEDLE = new RegExp(NEEDLES.join('|'), 'i');

/** Every place of `text` that holds a spelling of the needle, with the words around it (case-insensitive: a URL, a slug, a heading, a table cell, a chunk of JavaScript). */
export function needleHits(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(new RegExp(NEEDLE.source, 'gi'))) {
    out.push(text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).replace(/\s+/g, ' '));
  }
  return out;
}

function walk(dir: string, keep: (file: string) => boolean, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, keep, out);
    else if (keep(p)) out.push(p);
  }
  return out;
}

/** Every directory and file name under `base`, relative to it (the slug of a page is a directory of the build). */
function names(base: string, dir: string = base, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    out.push(relative(base, p));
    if (statSync(p).isDirectory()) names(base, p, out);
  }
  return out;
}

const TEXT = /\.(html|js|mjs|txt|xml|json|webmanifest|mdx|md|ts)$/;
const BLOG = join(ROOT, 'src', 'assets', 'content', 'blog');
const PUBLIC = join(ROOT, 'public');
const LIB = join(ROOT, 'src', 'app', 'lib');

const built = existsSync(BROWSER) ? walk(BROWSER, (f) => TEXT.test(f)) : [];
const articles = existsSync(BLOG) ? walk(BLOG, (f) => f.endsWith('.mdx')) : [];
const llmsFiles = existsSync(PUBLIC) ? readdirSync(PUBLIC).filter((f) => /^llms.*\.txt$/.test(f)).map((f) => join(PUBLIC, f)) : [];
const generated = existsSync(LIB) ? readdirSync(LIB).filter((f) => /^blog-.*\.generated\.ts$/.test(f)).map((f) => join(LIB, f)) : [];

function offenders(files: string[]): string[] {
  return files.flatMap((f) => needleHits(readFileSync(f, 'utf8')).map((c) => `${relative(ROOT, f)}: …${c}…`));
}

test('the guard reads the build, the articles, the llms files and the generated lists whole, not a sample (a check of nothing proves nothing)', () => {
  assert.ok(existsSync(BROWSER), `${BROWSER} is missing — run \`npm run build\` before this check.`);
  assert.ok(built.filter((f) => f.endsWith('.html')).length >= 20, 'fewer than 20 html files in the build');
  assert.ok(built.filter((f) => f.endsWith('.js')).length >= 5, 'the lazy chunks are not read');
  assert.ok(built.some((f) => f.endsWith('sitemap.xml')) && built.some((f) => f.endsWith('llms.txt')) && built.some((f) => f.endsWith('llms-full.txt')), 'the sitemap or an llms file of the build is not read');
  assert.ok(articles.filter((f) => !f.includes(`${join(BLOG, 'pl')}/`)).length >= 10, 'fewer than 10 English articles read');
  assert.ok(articles.filter((f) => f.includes(`${join(BLOG, 'pl')}/`)).length >= 1, 'no Polish article read');
  assert.deepEqual(llmsFiles.map((f) => relative(PUBLIC, f)).sort(), ['llms-full.txt', 'llms.txt'], 'public/ holds the two llms files');
  assert.ok(generated.length >= 5, 'the generated lists of the blog are not read');
});

test('no file of the build holds the name: no page, no chunk, no text file, no sitemap line', () => {
  assert.deepEqual(offenders(built), []);
});

test('no article holds the name, English or Polish: no row, no link, no list entry, no heading', () => {
  assert.deepEqual(offenders(articles), []);
});

test('no llms file of public/ holds the name', () => {
  assert.deepEqual(offenders(llmsFiles), []);
});

test('the generated lists of the blog (manifests, indexes, slugs) hold no name: they are made from the articles', () => {
  assert.deepEqual(offenders(generated), []);
});

test('no file or directory name holds the name: no slug in the build, no article file, no file of public/', () => {
  const all = [...(existsSync(BROWSER) ? names(BROWSER) : []), ...(existsSync(BLOG) ? names(BLOG) : []), ...(existsSync(PUBLIC) ? names(PUBLIC) : [])];
  assert.ok(all.length > 50, 'fewer than 50 names read');
  assert.deepEqual(all.filter((p) => NEEDLE.test(p)), []);
});

test('self-check: every spelling of the name is found, and the fair uses of the words around it are not', () => {
  const [joined, spaced, rethought, surname] = NEEDLES as [string, string, string, string];
  const spellings = [
    joined, joined.toUpperCase(), `${joined[0]!.toUpperCase()}${joined.slice(1, 4)}${joined[4]!.toUpperCase()}${joined.slice(5)}`, spaced, spaced.toUpperCase(),
    `https://${joined}.ai/ivy/order/`, `<a href="https://typelessity.com/blog/typelessity-vs-${joined}">x</a>`, `typelessity-vs-${joined}.mdx`, `<td>${joined} (read 2026-11-25)</td>`,
    rethought, rethought.toUpperCase(), surname, `${surname[0]!.toUpperCase()}${surname.slice(1)}`, `the ${spaced} pair`,
  ];
  for (const s of spellings) assert.ok(needleHits(s).length > 0, `a spelling that the guard misses: ${s}`);
  assert.equal(needleHits(`x ${joined} y ${spaced} z ${rethought} w ${surname}`).length, 4, 'each of the four spellings in one text is one hit');
  const fair = [
    'the booking widget books an appointment', 'a book about ivy and other climbing plants', 'we rethought the form', 'thought-provoking',
    'Book it now', 'the bookmark of the page', 're-think the flow', 'a bookish ivy-league reader',
  ];
  for (const f of fair) assert.deepEqual(needleHits(f), [], `a fair use that the guard flags: ${f}`);
});
