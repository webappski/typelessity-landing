import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { ogImagePath } from './og-image';
import { BLOG_POSTS } from './blog-manifest.generated';
import { BLOG_POSTS_PL } from './blog-manifest.pl.generated';

// The pair texts of the strategist carry `ogImage: "TODO-hero-typelessity-vs-<vendor>"` (a placeholder for a picture that does not exist). SeoService and articleLd put the origin
// in front of the value, so a value that is not a path printed «https://typelessity.comTODO-hero-…» as og:image, twitter:image and Article.image. The class is «an ogImage that is
// not a path of this site»: ogImagePath() lets a path through and drops everything else; the manifests are what it says of each file (the seam between the frontmatter and the pages).

test('ogImagePath lets a path of this site through and drops a placeholder, an address, an empty value and a non-string', () => {
  assert.equal(ogImagePath('/og-blog-best-ai-booking-widgets-2026.png'), '/og-blog-best-ai-booking-widgets-2026.png');
  assert.equal(ogImagePath('/og-image.jpg'), '/og-image.jpg');
  for (const value of ['TODO-hero-typelessity-vs-famulor', 'og-image.jpg', '', ' ', '//cdn.example.com/x.png', 'https://example.com/x.png', '/with space.png', undefined, null, 42, ['/a.png']]) {
    assert.equal(ogImagePath(value), undefined, `a value that is not a path passed: ${JSON.stringify(value)}`);
  }
});

test('the manifests carry for every article the ogImage that ogImagePath makes of its frontmatter, and a value that is not a path is in none of them', () => {
  const root = new URL('../../assets/content/blog/', import.meta.url);
  const dirs: Array<[URL, typeof BLOG_POSTS]> = [[root, BLOG_POSTS], [new URL('pl/', root), BLOG_POSTS_PL]];
  for (const [dir, posts] of dirs) {
    const files = readdirSync(dir).filter((f) => f.endsWith('.mdx'));
    assert.equal(posts.length, files.length, `${dir.pathname}: the manifest holds ${posts.length} posts for ${files.length} files`);
    for (const file of files) {
      const slug = file.replace(/\.mdx$/, '');
      const post = posts.find((p) => p.slug === slug);
      assert.ok(post, `${slug} is not in the manifest`);
      const fm = matter(readFileSync(new URL(file, dir), 'utf8')).data as { ogImage?: unknown };
      assert.equal(post!.ogImage, ogImagePath(fm.ogImage), `${slug}: the manifest carries another ogImage than the frontmatter says (run npm run build:blog)`);
    }
  }
  for (const post of [...BLOG_POSTS, ...BLOG_POSTS_PL]) assert.ok(post.ogImage === undefined || post.ogImage.startsWith('/'), `${post.slug}: ogImage ${post.ogImage} is not a path`);
});
