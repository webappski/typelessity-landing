import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { type Alternate, OG_LOCALE, SITE_ORIGIN, absoluteUrl, alternatesFor, langOfPath } from '../../lib/lang';
import { TranslationService } from '../../i18n/translation.service';

export const SITE_URL = SITE_ORIGIN;
export const SITE_NAME = 'Typelessity';

export interface SeoInput {
  title: string;
  description: string;
  path: string;
  /** The title already says the brand in its own words: no « — Typelessity» is added (only /how-it-works). */
  titleHasBrand?: true;
  ogImage?: string;
  type?: 'website' | 'article';
  publishedAt?: string;
  updatedAt?: string;
  author?: string;
  /**
   * The content of `<meta name="robots">`. Every call sets or removes the tag, so a tag put by one page never stays on the next one
   * (client-side navigation keeps the document): `noindex` on the 404 screen, `max-image-preview:large` on an article, none elsewhere.
   */
  robots?: 'noindex' | 'max-image-preview:large';
  /** The page has no address of its own to name (the 404 screen, which the platform also serves under a 410): no `<link rel="canonical">`. */
  noCanonical?: true;
  /**
   * The hreflang records of the page. Absent: the pair that needs no list of articles (`/` and `/pl`, `alternatesFor(path, [], [])`; every other page names none).
   * An article passes its own (`alternatesFor(path, EN_SLUGS, PL_SLUGS)`): this root service imports no list of slugs, a list in the chunk of every page is the class of FL-164 / FL-168.
   * Every call replaces the records of the call before (client-side navigation keeps the document); the 404 screen (`noCanonical`) names none.
   */
  alternates?: readonly Alternate[];
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);
  /** The hreflang records of the page now shown: the switch of language in the footer reads the same list that the `<head>` carries. The signal is kept in `TranslationService` (the start chunk), not here: the footer must not import this service. */
  readonly alternates = inject(TranslationService).pageAlternates;

  apply(input: SeoInput): void {
    const fullTitle = input.titleHasBrand ? input.title : `${input.title} — ${SITE_NAME}`;
    const url = canonicalUrl(input.path);
    const ogImage = input.ogImage ?? `${SITE_URL}/og-image.jpg`;

    this.title.setTitle(fullTitle);

    this.meta.updateTag({ name: 'description', content: input.description });
    this.meta.updateTag({ property: 'og:title', content: input.title });
    this.meta.updateTag({ property: 'og:description', content: input.description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:image', content: ogImage });
    this.meta.updateTag({ property: 'og:type', content: input.type ?? 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: SITE_NAME });
    this.meta.updateTag({ property: 'og:locale', content: OG_LOCALE[langOfPath(input.path)] });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: input.title });
    this.meta.updateTag({ name: 'twitter:description', content: input.description });
    this.meta.updateTag({ name: 'twitter:image', content: ogImage });

    if (input.type === 'article') {
      if (input.publishedAt) {
        this.meta.updateTag({ property: 'article:published_time', content: input.publishedAt });
      }
      if (input.updatedAt) {
        this.meta.updateTag({ property: 'article:modified_time', content: input.updatedAt });
      }
      if (input.author) {
        this.meta.updateTag({ property: 'article:author', content: input.author });
      }
    }

    if (input.robots) this.meta.updateTag({ name: 'robots', content: input.robots });
    else this.meta.removeTag('name="robots"');

    if (input.noCanonical) this.removeCanonical();
    else this.setCanonical(url);

    this.setAlternates(input.alternates ?? (input.noCanonical ? [] : alternatesFor(input.path, [], [])));
  }

  private setAlternates(alternates: readonly Alternate[]): void {
    this.doc.querySelectorAll('link[rel="alternate"][hreflang]').forEach((l) => l.remove());
    for (const a of alternates) {
      const link = this.doc.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', a.hreflang);
      link.setAttribute('href', a.href);
      this.doc.head.appendChild(link);
    }
    this.alternates.set(alternates);
  }

  private removeCanonical(): void {
    this.doc.querySelectorAll('link[rel="canonical"]').forEach((l) => l.remove());
  }

  private setCanonical(url: string): void {
    let link = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}

export function canonicalUrl(path: string): string {
  return absoluteUrl(path);
}
