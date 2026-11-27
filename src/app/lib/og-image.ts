// The `ogImage` of an article's frontmatter is a path on this site («/og-blog-<slug>.png»): SeoService and the Article JSON-LD put the origin in front of it. A value that is not a
// path («TODO-hero-typelessity-vs-famulor», the placeholder that every pair text of the strategist carries) would print «https://typelessity.comTODO-hero-…» as og:image, twitter:image
// and Article.image. The build keeps such a value out of the manifests (tools/build-blog-index.ts), and the page carries the common image, which e2e/seo-text-l12.spec.ts (C9) allows.
// A pure function in its own file so that the unit tier can test it: the tool runs the build when it is imported.
export function ogImagePath(value: unknown): string | undefined {
  return typeof value === 'string' && /^\/(?!\/)\S+$/.test(value) ? value : undefined;
}
