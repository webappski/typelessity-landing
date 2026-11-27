import type { BlogData } from '../pages/blog/blog-data';
import { BLOG_POSTS_PL, getBlogPostBySlugPl } from './blog-manifest.pl.generated';

/**
 * The articles of the Polish blog (TY-PL-SECTION). Its own module so that the Polish routes load it lazily and provide it as `BLOG_DATA`:
 * a static import from the English components would put the bodies of the Polish articles into every English page's chunk (P9).
 * Nothing imports this file until the Polish routes exist.
 */
export const PL_BLOG_DATA: BlogData = { lang: 'pl', posts: BLOG_POSTS_PL, bySlug: getBlogPostBySlugPl };
