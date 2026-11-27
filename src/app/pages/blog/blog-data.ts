import { InjectionToken } from '@angular/core';
import { BLOG_POSTS, getBlogPostBySlug } from '../../lib/blog-manifest.generated';
import type { Lang } from '../../lib/lang';
import { pilotSignupUrl } from '../home/home.content';
import type { BlogPost } from '../../lib/types';

/**
 * The articles one language of the blog shows (TY-PL-SECTION). The English blog is the default; the Polish routes provide their own from a lazy file (C3b),
 * so the bodies of the Polish articles never enter a chunk an English page loads.
 */
export interface BlogData {
  lang: Lang;
  posts: readonly BlogPost[];
  bySlug(slug: string): BlogPost | undefined;
}

export const EN_BLOG_DATA: BlogData = { lang: 'en', posts: BLOG_POSTS, bySlug: getBlogPostBySlug };

/**
 * The sign-up link of a block of the blog (CRO U1, 26.11): the Polish surfaces add `utm_campaign=pl` (one filter in the portal's report gives the Polish path), the English ones carry no such key.
 * `utm_medium` stays the place of the link, `utm_content` the construction; the helper of the home page (`pilotSignupUrl`) is not touched.
 */
export function blogSignupUrl(lang: Lang, medium: string, content: string): string {
  const url = new URL(pilotSignupUrl(medium, content));
  if (lang === 'pl') url.searchParams.set('utm_campaign', 'pl');
  return url.toString();
}

export const BLOG_DATA = new InjectionToken<BlogData>('BLOG_DATA', { providedIn: 'root', factory: () => EN_BLOG_DATA });
