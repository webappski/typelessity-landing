import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, map } from 'rxjs';
import { MarkdownComponent } from 'ngx-markdown';
import { provideSiteMarkdown } from '../../shared/site-markdown';
import { PLATFORM_ID } from '@angular/core';
import { TranslationService } from '../../i18n/translation.service';
import { JsonLdService } from '../../core/seo/json-ld.service';
import { SeoService } from '../../core/seo/seo.service';
import { NOT_FOUND_SEO } from '../../core/seo/not-found-seo';
import { articleLd } from '../../core/seo/schemas';
import { EN_SLUGS, PL_SLUGS } from '../../lib/blog-slugs.generated';
import { type Lang, SITE_ORIGIN, absoluteUrl, alternatesFor, blogPaths } from '../../lib/lang';
import { BLOG_DATA, blogSignupUrl } from './blog-data';
import { HomeVideoComponent } from '../home/video/home-video.component';
import { videoLd } from './video-ld';
import { videoFor } from './videos';
import { NameMarkPipe } from '../../shared/name-mark.pipe';

const JOURNAL_HEADING = /\n(?=## What changed in this article\s*\n)/;

/** Split an article body before its list of changes. No such heading → the whole body is the text. */
export function splitJournal(body: string): { text: string; journal: string } {
  const at = body.search(JOURNAL_HEADING);
  return at < 0 ? { text: body, journal: '' } : { text: body.slice(0, at), journal: body.slice(at + 1) };
}

@Component({
  selector: 'app-blog-post',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, MarkdownComponent, HomeVideoComponent, NameMarkPipe],
  providers: [provideSiteMarkdown()],
  styleUrl: './blog-post.component.scss',
  template: `
    @let p = post();

    <!-- Reading progress bar (CSS-driven via custom prop) -->
    <div class="blog-progress" [style.--read-progress.%]="progress()" aria-hidden="true"></div>

    <article class="blog-post" #articleEl>
      <a class="blog-post__back" [routerLink]="paths.hub">
        <span aria-hidden="true">←</span>
        <span>{{ t.t('blog.back') }}</span>
      </a>

      @if (p) {
        <header class="blog-post__head">
          <!-- D8 (FL-14): the separator is glued to the item after it (white-space: nowrap), so a wrapped line never ends on « · ». -->
          <div class="blog-post__meta">
            <span class="blog-post__cat">{{ t.tOr('cat.' + p.category, p.category) }}</span>
            &ngsp;<span class="blog-post__item"><span class="blog-post__sep" aria-hidden="true">·</span><time [attr.datetime]="p.publishedAt">{{ p.publishedAt | date:'mediumDate' }}</time></span>
            @if (p.updatedAt && p.updatedAt > p.publishedAt) {
              &ngsp;<span class="blog-post__item"><span class="blog-post__sep" aria-hidden="true">·</span><time [attr.datetime]="p.updatedAt">{{ t.t('blog.updated') }} {{ p.updatedAt | date:'mediumDate' }}</time></span>
            }
            &ngsp;<span class="blog-post__item"><span class="blog-post__sep" aria-hidden="true">·</span><span class="blog-post__readtime">{{ t.format('blog.minRead', { n: readingTime(p.body) }) }}</span></span>
            &ngsp;<span class="blog-post__item"><span class="blog-post__sep" aria-hidden="true">·</span><a class="blog-post__author" routerLink="/about">{{ p.author }}</a></span>
            <!-- TY-PL-SECTION: the switch of language is here only when the article has a twin (the same list as the hreflang of the head). The label is Polish on both sides (lang="pl"), the target is the other language (hreflang). -->
            @if (twin(); as tw) {
              &ngsp;<span class="blog-post__item"><span class="blog-post__sep" aria-hidden="true">·</span><a class="blog-post__author" [routerLink]="tw.path" [attr.hreflang]="tw.lang" lang="pl">{{ t.t(tw.lang === 'pl' ? 'switch.articleToPl' : 'switch.articleToEn') }}</a></span>
            }
          </div>
          <h1 class="blog-post__title" [innerHTML]="p.title | nameMark"></h1>
          <!-- The id is what the link of the player is described by (HomeVideoComponent: «video-lead video-note»). -->
          <p class="blog-post__lede" [attr.id]="video() ? 'video-lead' : null" [innerHTML]="p.description | nameMark"></p>
        </header>

        <!-- TYL-VIDEO-ARTICLE (founder 03.12): the player of an article about a video stands between the header and the text. -->
        @if (video(); as v) {
          <app-home-video class="blog-post__video" [video]="v" [eager]="true" />
        }

        <div class="blog-post__body">
          <markdown [data]="parts().text" />
        </div>

        <!-- L14 (CRO 4): the end of the text is a next step. The same block as /faq, /pricing, /install and /gdpr, above the list of changes, which stays last (C3). -->
        <section class="blog-post__cta how-cta" data-article-cta aria-labelledby="blog-cta-title">
          <h2 id="blog-cta-title" [innerHTML]="t.t('blog.cta.title') | nameMark"></h2>
          <div class="how-cta__actions">
            <a class="vc-btn vc-btn-primary vc-btn-lg" [href]="signupUrl('blog', 'free-pilot')">{{ t.t('blog.cta.button') }}</a>
            <p class="vc-cta-note">{{ t.t('blog.cta.note') }}</p>
            <a class="vc-btn vc-btn-ghost vc-btn-lg" routerLink="/how-it-works">{{ t.t('blog.cta.how') }}</a>
          </div>
        </section>

        @if (parts().journal) {
          <div class="blog-post__body blog-post__body--journal">
            <markdown [data]="parts().journal" />
          </div>
        }

        <footer class="blog-post__footer">
          <a class="blog-post__footer__back" [routerLink]="paths.hub">← {{ t.t('blog.allPosts') }}</a>
          <div class="blog-post__footer__share">
            <a [href]="shareUrl('twitter', p.title, p.slug)" target="_blank" rel="noopener">Twitter</a>
            <a [href]="shareUrl('linkedin', p.title, p.slug)" target="_blank" rel="noopener">LinkedIn</a>
            <a [href]="shareUrl('hn', p.title, p.slug)" target="_blank" rel="noopener">Hacker News</a>
          </div>
        </footer>
      } @else {
        <p>{{ t.t('blog.notFound') }} <a [routerLink]="paths.hub">{{ t.t('blog.back') }}</a>.</p>
      }
    </article>
  `,
})
export class BlogPostComponent implements AfterViewInit {
  protected readonly t = inject(TranslationService);
  private readonly data = inject(BLOG_DATA);
  protected readonly paths = blogPaths(this.data.lang);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly jsonLd = inject(JsonLdService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('slug') ?? '')),
    { initialValue: '' },
  );

  protected readonly post = computed(() => this.data.bySlug(this.slug()));
  /** The hreflang records of this article: its twin in the other language is named only if the article exists in both under one slug. ONE list for the `<head>` and for the switch, so they cannot differ. */
  private readonly alts = computed(() => {
    const p = this.post();
    return p ? alternatesFor(`${this.paths.base}/${p.slug}`, EN_SLUGS, PL_SLUGS) : [];
  });
  /** The twin of the article in the other language (path on the site and its language), or null: no twin, no switch. */
  protected readonly twin = computed((): { path: string; lang: Lang } | null => {
    const lang: Lang = this.data.lang === 'pl' ? 'en' : 'pl';
    const a = this.alts().find((x) => x.hreflang === lang);
    return a ? { path: a.href.slice(SITE_ORIGIN.length), lang } : null;
  });
  protected readonly progress = signal(0);
  /** The live record of the video this article names (videos.ts), or nothing. */
  protected readonly video = computed(() => videoFor(this.post()));
  /** CRO U1: the Polish articles say `utm_campaign=pl` on the link into the portal, the English ones carry no such key (blogSignupUrl). */
  protected readonly signupUrl = (medium: string, content: string): string => blogSignupUrl(this.data.lang, medium, content);
  /** The text of the article and, apart, its list of changes («## What changed in this article», always the last section): the block «Try it free» stands between them. */
  protected readonly parts = computed(() => splitJournal(this.post()?.body ?? ''));

  constructor() {
    // The Article node belongs to the page that shows the article: a client-side step to another page must not leave it in the <head> (the Polish hub removes its Blog node the same way).
    this.destroyRef.onDestroy(() => {
      this.jsonLd.remove('article');
      this.jsonLd.remove('video');
    });
    effect(() => {
      const p = this.post();
      if (!p) {
        this.jsonLd.remove('article');
        this.jsonLd.remove('video');
        // An address with no article is shown as the 404 screen's head, whatever document the platform put under it (the home page today, 404.html once the platform answers 404): noindex, no canonical (SEO24-TYL-2).
        this.seo.apply(NOT_FOUND_SEO);
        return;
      }
      const path = `${this.paths.base}/${p.slug}`;
      this.seo.apply({
        title: p.title,
        description: p.description,
        path,
        ogImage: p.ogImage ? `https://typelessity.com${p.ogImage}` : undefined,
        type: 'article',
        // A title that already says the brand (the English «Famulor or Typelessity: …» of a pair, the Polish «…porównanie z Typelessity») is not given « — Typelessity» again; the other English titles do not carry the word «Typelessity» (the check is case-sensitive, «typelessity.com» does not count) and keep the suffix.
        ...(p.title.includes('Typelessity') ? { titleHasBrand: true as const } : {}),
        publishedAt: p.publishedAt,
        updatedAt: p.updatedAt,
        author: p.author,
        // Google, «Image SEO best practices» / Discover: a large preview needs the tag (L12, C9). SeoService removes it on every other page.
        robots: 'max-image-preview:large',
        alternates: this.alts(),
      });
      this.jsonLd.set('article', articleLd(p, this.data.lang));
      const v = this.video();
      if (v) this.jsonLd.set('video', videoLd(v, absoluteUrl(path)));
      else this.jsonLd.remove('video');
    });
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    fromEvent(window, 'scroll', { passive: true })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const docH = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
        this.progress.set(pct);
      });
  }

  /** Approximate reading time at ~230 wpm (industry standard for technical longform). */
  protected readingTime(body: string): number {
    const words = body.trim().split(/\s+/).length;
    return Math.max(1, Math.round(words / 230));
  }

  protected shareUrl(network: 'twitter' | 'linkedin' | 'hn', title: string, slug: string): string {
    const url = absoluteUrl(`${this.paths.base}/${slug}`);
    const t = encodeURIComponent(title);
    const u = encodeURIComponent(url);
    switch (network) {
      case 'twitter':
        return `https://twitter.com/intent/tweet?text=${t}&url=${u}`;
      case 'linkedin':
        return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
      case 'hn':
        return `https://news.ycombinator.com/submitlink?u=${u}&t=${t}`;
    }
  }
}
