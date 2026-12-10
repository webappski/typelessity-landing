import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';
import { parse, parseFragment, type DefaultTreeAdapterTypes } from 'parse5';
import { MARK_RE, unmarkName } from './name-mark';
import { slugify } from '../src/app/core/utils/slugify';
import { FAQ_GROUPS } from '../src/app/pages/faq/faq.content';

// TYL-NAME-NOTRANSLATE (founder 10.12): «Typelessity» means «without typing»; a browser translator turns it into «atypicality», so every visible mention of
// the name is closed to translation. The mark is a span (one word) or the attribute on an element that is the name and nothing else. These checks read the
// built pages and the real renderer of the articles, with parse5 (the WHATWG tree Chrome builds). LANDING_DIST and LANDING_BLOG_DIR point mutants at copies.

const ROOT = new URL('..', import.meta.url).pathname;
const BROWSER = process.env['LANDING_DIST'] ?? join(ROOT, 'dist', 'typelessity-landing', 'browser');
const BLOG_DIR = process.env['LANDING_BLOG_DIR'] ?? join(ROOT, 'src', 'assets', 'content', 'blog');

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const NAME = /typelessity/i;
const NAME_G = /typelessity/gi;
/** Nothing in these is read by a visitor, or is out of the class (a code sample, the widget's own shadow DOM). */
const NOT_VISIBLE = new Set(['script', 'style', 'template', 'noscript', 'code', 'pre', 'typelessity-widget']);

const isElement = (n: Node): n is Element => 'tagName' in n;
const childrenOf = (n: Node): Node[] => ('childNodes' in n ? (n.childNodes as Node[]) : []);
const attr = (el: Element, name: string): string | undefined => el.attrs.find((a) => a.name === name)?.value;
const classesOf = (el: Element): string[] => (attr(el, 'class') ?? '').split(/\s+/).filter(Boolean);
const textOf = (n: Node): string => (n.nodeName === '#text' ? (n as DefaultTreeAdapterTypes.TextNode).value : childrenOf(n).map(textOf).join(''));

/** An inserted mark, as the HTML writes it: MARK_RE is the one definition (an attribute order or an `_ngcontent` attribute does not change it). */
const isMark = (el: Element): boolean =>
  el.tagName === 'span' && new RegExp(MARK_RE.source).test(`<span ${el.attrs.map((a) => `${a.name}="${a.value}"`).join(' ')}></span>`);

/** HTML Living Standard, `translate`: the nearest ancestor that carries the attribute decides; "no" switches translation off. */
const translationOff = (el: Element | null): boolean => {
  for (let n: Node | null = el; n && isElement(n); n = n.parentNode as Node | null) {
    const v = attr(n, 'translate');
    if (v === undefined) continue;
    return v.toLowerCase() === 'no';
  }
  return false;
};

interface Page { name: string; html: string; doc: Node }
const pages = (): Page[] => {
  if (!existsSync(BROWSER)) throw new Error(`${BROWSER} missing — run \`npm run build\` before this check.`);
  return (readdirSync(BROWSER, { recursive: true }) as string[])
    .filter((f) => f.endsWith('index.html') || f === '404.html')
    .sort()
    .map((f) => {
      const html = readFileSync(join(BROWSER, f), 'utf8');
      return { name: f, html, doc: parse(html) as unknown as Node };
    });
};
const PAGES = pages();

const bodyOf = (doc: Node): Element => {
  const html = childrenOf(doc).find((c) => isElement(c) && c.tagName === 'html') as Element;
  return childrenOf(html).find((c) => isElement(c) && c.tagName === 'body') as Element;
};

/** Every element of the tree (comments and text excluded), in document order. */
const elementsOf = (root: Node): Element[] => {
  const out: Element[] = [];
  const walk = (n: Node): void => {
    if (isElement(n)) out.push(n);
    childrenOf(n).forEach(walk);
  };
  walk(root);
  return out;
};

/** Visible text nodes that contain the name, with the element that holds each. */
const namedTexts = (root: Node): { text: string; parent: Element }[] => {
  const out: { text: string; parent: Element }[] = [];
  const walk = (n: Node, parent: Element | null): void => {
    if (n.nodeName === '#text') {
      const value = (n as DefaultTreeAdapterTypes.TextNode).value;
      if (parent && NAME.test(value)) out.push({ text: value, parent });
      return;
    }
    if (isElement(n) && NOT_VISIBLE.has(n.tagName)) return;
    childrenOf(n).forEach((c) => walk(c, isElement(n) ? n : parent));
  };
  walk(root, null);
  return out;
};

const countName = (s: string): number => (s.match(NAME_G) ?? []).length;

test('G1 every visible mention of the name stands where translation is off — pages and marks counted', () => {
  assert.ok(PAGES.length >= 40, `too few built pages (${PAGES.length}) — is LANDING_DIST right?`);
  let unmarked = 0;
  let marks = 0;
  const examples: string[] = [];
  for (const p of PAGES) {
    marks += elementsOf(p.doc).filter(isMark).length;
    for (const { text, parent } of namedTexts(bodyOf(p.doc))) {
      if (translationOff(parent)) continue;
      unmarked += countName(text);
      if (examples.length < 12) examples.push(`${p.name} <${parent.tagName} class="${attr(parent, 'class') ?? ''}"> «${text.trim().slice(0, 60)}»`);
    }
  }
  assert.equal(unmarked, 0, `unmarked visible names: ${unmarked} (expected 0)\n${examples.join('\n')}`);
  assert.ok(marks >= 1000, `marks: ${marks} (expected ≥ 1000)`);
});

test('G1a a mark holds exactly one word — never a preposition, a dash or a non-breaking space next to the name', () => {
  const bad: string[] = [];
  for (const p of PAGES) {
    for (const el of elementsOf(p.doc).filter(isMark)) {
      const text = textOf(el);
      if (!/^\S*typelessity\S*$/i.test(text)) bad.push(`${p.name}: ${JSON.stringify(text)}`);
    }
  }
  assert.deepEqual(bad.slice(0, 10), [], 'a mark holds more or less than one word');
});

test('G2 marks are not nested and do not stand inside code or pre', () => {
  const bad: string[] = [];
  for (const p of PAGES) {
    for (const el of elementsOf(p.doc).filter(isMark)) {
      for (let n = el.parentNode as Node | null; n && isElement(n); n = n.parentNode as Node | null) {
        if (isMark(n)) bad.push(`${p.name}: a mark inside a mark`);
        if (n.tagName === 'code' || n.tagName === 'pre') bad.push(`${p.name}: a mark inside <${n.tagName}>`);
      }
    }
  }
  assert.deepEqual(bad.slice(0, 10), [], 'marks nested or in code');
});

test('G3 every in-page link finds its id, the ids of the FAQ are slugify(question), no id carries markup', () => {
  const bad: string[] = [];
  for (const p of PAGES) {
    const all = elementsOf(p.doc);
    const ids = new Set(all.map((e) => attr(e, 'id')).filter((v): v is string => !!v));
    for (const e of all) {
      const href = attr(e, 'href');
      if (href && href.startsWith('#') && href.length > 1 && !ids.has(href.slice(1))) bad.push(`${p.name}: ${href} has no target`);
    }
    for (const id of ids) if (/[<]|translate/.test(id)) bad.push(`${p.name}: id ${JSON.stringify(id)} carries markup`);
    if (p.name === 'faq/index.html') {
      const questions = FAQ_GROUPS.flatMap((g) => g.items.map((i) => i.q));
      assert.ok(questions.length >= 20, `too few FAQ questions (${questions.length})`);
      for (const q of questions) if (!ids.has(slugify(q))) bad.push(`faq: no id ${slugify(q)}`);
    }
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('G4 the name stands in no alt, title, placeholder, aria-label or value', () => {
  const bad: string[] = [];
  let controls = 0;
  for (const p of PAGES) {
    for (const e of elementsOf(p.doc)) {
      for (const a of e.attrs) {
        if (!['alt', 'title', 'placeholder', 'aria-label', 'value'].includes(a.name)) continue;
        controls++;
        if (NAME.test(a.value)) bad.push(`${p.name}: <${e.tagName} ${a.name}="${a.value.slice(0, 40)}">`);
      }
    }
  }
  assert.ok(controls >= 100, `control: too few such attributes (${controls})`);
  assert.deepEqual(bad.slice(0, 10), []);
});

test('G5 every article, English and Polish, rendered by the real renderer: the name is marked, nothing else changes', async () => {
  const { buildRenderer } = await import('../src/app/shared/site-markdown-renderer');
  const mdx = (readdirSync(BLOG_DIR, { recursive: true }) as string[]).filter((f) => f.endsWith('.mdx')).sort();
  assert.ok(mdx.length >= 10, `too few articles (${mdx.length}) — is LANDING_BLOG_DIR right?`);
  // The marked side is built the way the site builds it, with no argument: a default that stops marking is caught here.
  const render = (content: string, side: 'site' | 'unmarked'): string =>
    marked.parse(content, { renderer: side === 'site' ? buildRenderer() : buildRenderer({ markName: false }), gfm: true, breaks: false }) as string;
  const bad: string[] = [];
  let named = 0;
  for (const f of mdx) {
    const { content } = matter(readFileSync(join(BLOG_DIR, f), 'utf8'));
    const out = render(content, 'site');
    const plain = render(content, 'unmarked');
    if (!NAME.test(plain)) continue;
    named++;
    if (unmarkName(out) !== plain) bad.push(`${f}: unmarking does not give the unmarked output back`);
    const tree = parseFragment(out) as unknown as Node;
    for (const { text, parent } of namedTexts(tree)) if (!translationOff(parent)) bad.push(`${f}: unmarked name ${countName(text)} «${text.trim().slice(0, 50)}»`);
    for (const e of elementsOf(tree)) {
      for (const a of e.attrs) if (a.value.includes('<')) bad.push(`${f}: markup in attribute ${a.name} of <${e.tagName}>`);
      if (e.tagName === 'code' || e.tagName === 'pre') for (const inner of elementsOf(e).slice(1)) if (isMark(inner)) bad.push(`${f}: a mark inside <${e.tagName}>`);
    }
  }
  assert.ok(named >= 10, `too few articles contain the name (${named})`);
  // No article has the name in a code span, so the loop alone cannot see a mark that gets into one: a made-up paragraph does.
  const madeUp = 'Typelessity `Typelessity` [Typelessity](https://typelessity.com/a) ![Typelessity](https://typelessity.com/i.png)';
  const out = render(madeUp, 'site');
  assert.equal(unmarkName(out), render(madeUp, 'unmarked'), 'made-up paragraph: unmarking does not give the unmarked output back');
  assert.equal(out.match(MARK_RE)?.length, 2, `made-up paragraph: the running word and the link text are marked, nothing else — ${out}`);
  for (const kept of ['<code>Typelessity</code>', 'href="https://typelessity.com/a"', 'src="https://typelessity.com/i.png"', 'alt="Typelessity"']) {
    assert.ok(out.includes(kept), `made-up paragraph: ${kept} is not as written — ${out}`);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

// ---- G6: a mark must not become a flex or grid item: the spaces around it would vanish. The compiled CSS says which parents are such containers.

interface Compound { tag?: string; id?: string; classes: string[] }
interface Chain { parts: Compound[]; child: boolean[] }

/** All rules of the compiled CSS whose declarations make a flex or grid box; media blocks are entered, keyframes and font faces skipped. */
const flexSelectors = (css: string): string[] => {
  const out: string[] = [];
  const walk = (src: string): void => {
    let i = 0;
    let head = '';
    while (i < src.length) {
      const c = src[i];
      if (c === '{') {
        let depth = 1;
        let j = i + 1;
        for (; j < src.length && depth; j++) depth += src[j] === '{' ? 1 : src[j] === '}' ? -1 : 0;
        const body = src.slice(i + 1, j - 1);
        const selector = head.trim();
        if (/^@(media|supports|layer|container)/.test(selector)) walk(body);
        else if (!selector.startsWith('@') && /(^|;)\s*display\s*:\s*(inline-)?(flex|grid)\b/.test(body)) out.push(...selector.split(',').map((s) => s.trim()));
        head = '';
        i = j;
        continue;
      }
      if (c === ';' || c === '}') head = '';
      else head += c;
      i++;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return [...new Set(out)];
};

/** A selector of tags, ids and classes joined by descendant and child; everything else (pseudo-class, attribute, + ~ *) is not checked here (P2 holds it in Chrome). */
const parseSelector = (selector: string): Chain | null => {
  const s = selector.replace(/\[_ng(content|host)-[^\]]*\]/g, '');
  if (/[:[\]+~*()]/.test(s)) return null;
  const tokens = s.replace(/\s*>\s*/g, ' > ').split(/\s+/).filter(Boolean);
  const parts: Compound[] = [];
  const child: boolean[] = [];
  let pending = false;
  for (const t of tokens) {
    if (t === '>') {
      pending = true;
      continue;
    }
    const tag = /^[a-zA-Z][\w-]*/.exec(t)?.[0];
    const id = /#([\w-]+)/.exec(t)?.[1];
    const classes = [...t.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
    if (!tag && !id && !classes.length) return null;
    parts.push({ tag, id, classes });
    child.push(pending);
    pending = false;
  }
  return parts.length ? { parts, child } : null;
};

const matchesCompound = (el: Element, c: Compound): boolean =>
  (!c.tag || el.tagName === c.tag.toLowerCase()) && (!c.id || attr(el, 'id') === c.id) && c.classes.every((k) => classesOf(el).includes(k));

const matchesChain = (el: Element, chain: Chain, i = chain.parts.length - 1): boolean => {
  if (!matchesCompound(el, chain.parts[i])) return false;
  if (i === 0) return true;
  let p = el.parentNode as Node | null;
  while (p && isElement(p)) {
    if (matchesChain(p, chain, i - 1)) return true;
    if (chain.child[i]) return false;
    p = p.parentNode as Node | null;
  }
  return false;
};

test('G6 the parent of an inserted mark is no flex or grid container of the compiled CSS', () => {
  let css = (readdirSync(BROWSER) as string[]).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(BROWSER, f), 'utf8')).join('\n');
  for (const p of PAGES) for (const e of elementsOf(p.doc)) if (e.tagName === 'style') css += '\n' + textOf(e);
  const unchecked = new Set<string>();
  const chains: Chain[] = [];
  for (const s of flexSelectors(css)) {
    const c = parseSelector(s);
    if (c) chains.push(c);
    else unchecked.add(s);
  }
  assert.ok(chains.length >= 50, `control: too few flex or grid selectors read from the CSS (${chains.length})`);
  for (const s of unchecked) console.log(`unchecked: ${s}`);
  const bad = new Map<string, string>();
  for (const p of PAGES) {
    for (const el of elementsOf(p.doc).filter(isMark)) {
      const parent = el.parentNode as Element;
      const hit = chains.find((c) => matchesChain(parent, c));
      if (hit) bad.set(`<${parent.tagName} class="${attr(parent, 'class') ?? ''}">`, p.name);
    }
  }
  assert.deepEqual([...bad].slice(0, 15), [], 'a mark is a flex or grid item (the spaces around it vanish): wrap the whole text in one <span [innerHTML]>');
});

test('G7 the functions: one word is marked, code and marked elements are skipped, the legal forms stay', async () => {
  const { markNameInText, markNameInHtml, escapeHtml, MARK_OPEN, MARK_CLOSE, MARK_RE: re, unmarkName: un } = await import('../src/app/shared/name-mark');
  const m = (w: string): string => `${MARK_OPEN}${w}${MARK_CLOSE}`;
  const cases: ReadonlyArray<readonly [string, string]> = [
    ['Typelessity&#39;s plan', `${m('Typelessity&#39;s')} plan`],
    ['Typelessity.', m('Typelessity.')],
    ['(Typelessity)', m('(Typelessity)')],
    ['see typelessity.com/llms.txt', `see ${m('typelessity.com/llms.txt')}`],
    ['…/dpa-typelessity', m('…/dpa-typelessity')],
    ['a Typelessity', `a ${m('Typelessity')}`],
    ['a\u00a0Typelessity', `a\u00a0${m('Typelessity')}`],
    ['a&nbsp;Typelessity', `a&nbsp;${m('Typelessity')}`],
    ['Typelessity\u00a0–', `${m('Typelessity')}\u00a0–`],
    ['TypelessForm and Webappski', 'TypelessForm and Webappski'],
  ];
  for (const [input, want] of cases) assert.equal(markNameInText(input), want, `markNameInText(${JSON.stringify(input)})`);
  assert.equal(escapeHtml('<b> & "Typelessity"'), '&lt;b&gt; &amp; &quot;Typelessity&quot;');
  assert.equal(
    markNameInHtml(`<p>Typelessity <code>typelessity</code><pre>Typelessity</pre> ${m('Typelessity')} <a href="https://typelessity.com">Typelessity</a></p>`),
    `<p>${m('Typelessity')} <code>typelessity</code><pre>Typelessity</pre> ${m('Typelessity')} <a href="https://typelessity.com">${m('Typelessity')}</a></p>`,
  );
  assert.equal(markNameInHtml('<script>var a="Typelessity";</script><!-- Typelessity --><style>.Typelessity{}</style>'), '<script>var a="Typelessity";</script><!-- Typelessity --><style>.Typelessity{}</style>');
  const scoped = '_ngcontent-ng-c1=""';
  for (const mark of [m('X'), m('X').replace('<span ', `<span ${scoped} `), m('X').replace('>X', ` ${scoped}>X`)]) {
    assert.equal(un(mark), 'X', `unmarkName(${mark})`);
    assert.ok(new RegExp(re.source).test(mark));
  }
  const own = m('X').replace('<span ', '<span class="vc-logo-text" ');
  assert.equal(un(own), own, 'an element that carries a class is not an inserted mark');
});

test('G7b the pipe and the mark module stay free of marked: nothing of the article renderer reaches the main bundle', () => {
  for (const f of ['src/app/shared/name-mark.ts', 'src/app/shared/name-mark.pipe.ts']) {
    const src = readFileSync(join(ROOT, f), 'utf8');
    assert.ok(!/from\s+['"](marked|ngx-markdown|\.\/site-markdown[\w-]*)['"]/.test(src), `${f} imports the article renderer`);
  }
});

test('G8 the edge of a mark never cuts a word', () => {
  const bad: string[] = [];
  for (const p of PAGES) {
    for (const el of elementsOf(p.doc).filter(isMark)) {
      const siblings = childrenOf(el.parentNode as Node);
      const i = siblings.indexOf(el);
      const before = siblings[i - 1];
      const after = siblings[i + 1];
      if (before?.nodeName === '#text' && /\S$/.test(textOf(before))) bad.push(`${p.name}: «${textOf(before).slice(-12)}|${textOf(el)}»`);
      if (after?.nodeName === '#text' && /^\S/.test(textOf(after))) bad.push(`${p.name}: «${textOf(el)}|${textOf(after).slice(0, 12)}»`);
    }
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('G9b nothing in <head> or in JSON-LD is marked', () => {
  const bad: string[] = [];
  for (const p of PAGES) {
    const head = /<head[\s>][\s\S]*?<\/head>/i.exec(p.html)?.[0] ?? '';
    if (!head) bad.push(`${p.name}: no head`);
    if (/translate=|<span/i.test(head.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ''))) bad.push(`${p.name}: a mark in <head>`);
    for (const m of p.html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) if (/translate=|<span|\\u003cspan/i.test(m[1])) bad.push(`${p.name}: a mark in JSON-LD`);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});
