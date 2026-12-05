// Build-time: scan src/assets/content/blog/*.mdx, parse frontmatter,
// emit src/app/lib/blog-manifest.generated.ts with full BlogPost[] (body inlined for SSR) and, beside it, the slim
// src/app/lib/blog-index.generated.ts (no bodies: for pages that only list posts, L4).
// The Polish articles (CP05) are read the same way from src/assets/content/blog/pl/*.mdx into a second pair of files
// (blog-manifest.pl.generated.ts, blog-index.pl.generated.ts) with their own export names: one slug can exist in both languages,
// so the two lists must never be merged into one BLOG_POSTS / BLOG_SLUGS. A missing pl/ folder gives two empty lists.
// Run via `npm run build:blog` (also wired as a prebuild step).

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import matter from 'gray-matter';
import { compareEditorial } from '../src/app/lib/blog-order';
import { ogImagePath } from '../src/app/lib/og-image';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC_DIR = join(ROOT, 'src/assets/content/blog');
const PL_SRC_DIR = join(SRC_DIR, 'pl');
const OUT_FILE = join(ROOT, 'src/app/lib/blog-manifest.generated.ts');
const INDEX_FILE = join(ROOT, 'src/app/lib/blog-index.generated.ts');
const PL_OUT_FILE = join(ROOT, 'src/app/lib/blog-manifest.pl.generated.ts');
const PL_INDEX_FILE = join(ROOT, 'src/app/lib/blog-index.pl.generated.ts');
const SLUGS_FILE = join(ROOT, 'src/app/lib/blog-slugs.generated.ts');

interface Frontmatter {
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
  author: string;
  category: string;
  tags: string[];
  ogImage?: string;
  /** The key of the video the article is about in src/app/pages/blog/videos.ts: the page shows the player under the header once that record is live (TYL-VIDEO-ARTICLE). */
  video?: string;
}

interface LangBuild {
  /** Folder with the .mdx files; read non-recursively (a sub-folder is another language, never part of this list). */
  srcDir: string;
  /** Written as the `Source:` line of the banner. */
  sourceGlob: string;
  manifestFile: string;
  indexFile: string;
  /** The exported names: '' keeps the English ones (BLOG_POSTS, getBlogPostBySlug), '_PL' / 'Pl' the Polish ones. */
  constSuffix: '' | '_PL';
  fnSuffix: '' | 'Pl';
  /** True: a missing folder is an empty list (pl/ before the first Polish article); false: a missing folder is an error. */
  optionalDir: boolean;
  label: string;
}

/** Builds the manifest and the slim index of one language; returns the slugs in the order of the manifest (the caller writes the slug list, `blog-slugs.generated.ts`). */
function buildLang(b: LangBuild): string[] {
  const files = b.optionalDir && !existsSync(b.srcDir) ? [] : readdirSync(b.srcDir).filter((f) => f.endsWith('.mdx'));

  const posts = files
    .map((file) => {
      const slug = basename(file, '.mdx');
      const raw = readFileSync(join(b.srcDir, file), 'utf8');
      const { data, content } = matter(raw);
      const fm = data as Frontmatter;
      const ogImage = ogImagePath(fm.ogImage);
      if (fm.ogImage !== undefined && ogImage === undefined) console.log(`· ${slug}${b.label}: ogImage "${String(fm.ogImage)}" is not a path of this site, left out (the page carries the common image)`);
      return {
        slug,
        title: fm.title,
        description: fm.description,
        publishedAt: fm.publishedAt,
        updatedAt: fm.updatedAt,
        author: fm.author,
        category: fm.category,
        tags: fm.tags,
        ogImage,
        video: fm.video,
        body: content.trim(),
      };
    })
    .sort(compareEditorial);

  const banner =
    '// AUTO-GENERATED — do not edit by hand.\n' +
    `// Source: ${b.sourceGlob}\n` +
    '// Regenerate: npm run build:blog\n\n';

  const out =
    banner +
    "import type { BlogPost } from './types';\n\n" +
    `export const BLOG_POSTS${b.constSuffix}: BlogPost[] = ${JSON.stringify(posts, null, 2)};\n\n` +
    `export const BLOG_SLUGS${b.constSuffix}: string[] = BLOG_POSTS${b.constSuffix}.map((p) => p.slug);\n\n` +
    `export function getBlogPostBySlug${b.fnSuffix}(slug: string): BlogPost | undefined {\n` +
    `  return BLOG_POSTS${b.constSuffix}.find((p) => p.slug === slug);\n` +
    '}\n';

  writeFileSync(b.manifestFile, out, 'utf8');
  console.log(`✓ blog manifest${b.label}: ${posts.length} posts → ${b.manifestFile.replace(ROOT, '')}`);

  // The slim index (L4): the same posts without their bodies, for the pages that only list articles (the home page draws three cards).
  // The manifest above carries every body for SSR (~110 kB, 30 kB gzipped); a page that imported it would ship all of that to draw
  // three titles. The two files are written from the same list in the same run, so a title cannot differ between them.
  const index = posts.map(({ slug, title, description, publishedAt, updatedAt, category }) => ({ slug, title, description, publishedAt, updatedAt, category }));
  writeFileSync(
    b.indexFile,
    banner +
      "import type { BlogIndexEntry } from './types';\n\n" +
      `export const BLOG_INDEX${b.constSuffix}: BlogIndexEntry[] = ${JSON.stringify(index, null, 2)};\n\n` +
      `export function getBlogIndexEntry${b.fnSuffix}(slug: string): BlogIndexEntry | undefined {\n` +
      `  return BLOG_INDEX${b.constSuffix}.find((p) => p.slug === slug);\n` +
      '}\n',
    'utf8',
  );
  console.log(`✓ blog index${b.label}: ${index.length} posts → ${b.indexFile.replace(ROOT, '')}`);
  return posts.map((p) => p.slug);
}

const enSlugs = buildLang({
  srcDir: SRC_DIR,
  sourceGlob: 'src/assets/content/blog/*.mdx',
  manifestFile: OUT_FILE,
  indexFile: INDEX_FILE,
  constSuffix: '',
  fnSuffix: '',
  optionalDir: false,
  label: '',
});

const plSlugs = buildLang({
  srcDir: PL_SRC_DIR,
  sourceGlob: 'src/assets/content/blog/pl/*.mdx',
  manifestFile: PL_OUT_FILE,
  indexFile: PL_INDEX_FILE,
  constSuffix: '_PL',
  fnSuffix: 'Pl',
  optionalDir: true,
  label: ' (pl)',
});

// The slim slug lists of both languages (TY-PL-SECTION, FL-164): the only thing the root SeoService may know about the blog, to name a pair of articles in hreflang.
// Not `BLOG_SLUGS*` on purpose: those names live in the manifests with the bodies, and an import from the wrong file would bring ~110 kB back. Written after both
// builds from the lists they returned, so it cannot differ from the manifests (e2e/pl-section.spec.ts P10 compares them).
writeFileSync(
  SLUGS_FILE,
  '// AUTO-GENERATED — do not edit by hand.\n' +
    '// Source: src/assets/content/blog/*.mdx and src/assets/content/blog/pl/*.mdx (the names of the files)\n' +
    '// Regenerate: npm run build:blog\n\n' +
    `export const EN_SLUGS: readonly string[] = ${JSON.stringify(enSlugs, null, 2)};\n\n` +
    `export const PL_SLUGS: readonly string[] = ${JSON.stringify(plSlugs, null, 2)};\n`,
  'utf8',
);
console.log(`✓ blog slugs: ${enSlugs.length} en, ${plSlugs.length} pl → ${SLUGS_FILE.replace(ROOT, '')}`);
