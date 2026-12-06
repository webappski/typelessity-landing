import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../../i18n/translation.service';
import { SeoService } from '../../core/seo/seo.service';
import { JsonLdService } from '../../core/seo/json-ld.service';
import { blogLd } from '../../core/seo/schemas';
import { LANDING_LANGUAGES } from '../../core/languages/landing-languages';
import { blogPaths } from '../../lib/lang';
import { HOME, PILOT_REQUESTS } from '../home/home.content';
import { BLOG_DATA, blogSignupUrl } from './blog-data';

/** A price the Polish way (CLDR `pl`: the number, then «€»; «,» is the decimal mark, no group separator under 10 000): «149 €», «1099 €». The English «€1,099» reads as one euro and nine cents. */
const EURO_PL = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
/** The złoty the Polish way: «671 zł» (CLDR `pl`: the number, a no-break space, «zł»; no group separator under 10 000). */
const PLN_PL = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', minimumFractionDigits: 0, maximumFractionDigits: 0 });
/** Founder 2026-12-06 («по 4.5, наверное. Посчитай, сколько это будет в польских злотых, округли, и вот оно и будет сумма»; «мы не выставляем фактуры в евро для ПОЛЯКОВ … просто напиши для них сумму в польских злотых»): the złoty sum of a tier = the euro price × 4,5, rounded. The page prints the sums only: no rate, no date, no «ok.», nothing about the invoice. Changed only by the founder's word. */
const PLN_PER_EUR = 4.5;

/**
 * The Polish hub `/pl` (TY-PL-SECTION): the meaning of the home page in Polish (what it is, three steps, the four prices, the next step) and, below, the Polish articles.
 * A component of its own, not `BlogListComponent`: the list's `ngOnInit` applies `seo.blog.*` and `blogLd` of the English blog, which would overwrite the SEO of the hub, and it draws a second `<h1>`.
 * Loaded only by the lazy Polish routes, so the home content it imports never enters the chunk of the English blog (P9, owner §6 п.4).
 * The look is the one that already exists: the classes of the list (`blog-hero__*`, `blog-archive__*`, `blog-row__*`) from the same stylesheet, no new class (a new one = stop, brief to `designer`).
 * The one block that is not of the list is the next step after the prices (A2+B1): the block that ends every Polish article, with its class names; its rules are a copy in pl-hub.component.scss, so the stylesheet of the English /blog is not touched.
 */
@Component({
  selector: 'app-pl-hub',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe],
  styleUrls: ['./blog-list.component.scss', './pl-hub.component.scss'],
  template: `
    <section class="blog-hero">
      <div class="blog-hero__inner">
        <div class="blog-hero__kicker">
          <span class="blog-hero__bar"></span>
          <span>{{ t.t('list.kicker') }}</span>
        </div>
        <h1 class="blog-hero__title">{{ t.t('hub.h1') }}</h1>
        <p class="blog-hero__sub">{{ t.t('hub.sub') }}</p>
        <p class="blog-hero__sub">{{ who }}</p>
      </div>
    </section>

    <section class="blog-archive">
      <div class="blog-archive__group">
        <header class="blog-archive__head">
          <h2 class="blog-archive__title">{{ t.t('hub.how.title') }}</h2>
        </header>
        <p class="blog-row__desc">{{ t.t('hub.how.lead') }}</p>
        <ol>
          <li>{{ t.t('hub.how.1') }}</li>
          <li>{{ t.t('hub.how.2') }}</li>
          <li>{{ t.t('hub.how.3') }}</li>
        </ol>
        <p class="blog-row__desc">{{ pricing }} {{ pricingPln }}</p>
        <p class="blog-row__desc">{{ moreParts[0] }}<a routerLink="/pricing">{{ t.t('hub.pricing.link') }}</a>{{ moreParts[1] }}</p>
        <!-- A2+B1 (founder 2026-11-26): the next step stands right after the prices and before the list of articles — the block that ends every Polish article (blog-post.component.ts), the keys blog.cta.*.
             The attribution is the hub's own (pl-hub, utm_campaign=pl: the Polish path in one filter, CRO U1); the paragraph below no longer repeats the link (CRO H2); e2e/pl-section.spec.ts A2 holds the href. -->
        <section class="blog-post__cta how-cta" data-hub-cta aria-labelledby="hub-cta-title">
          <h2 id="hub-cta-title">{{ t.t('blog.cta.title') }}</h2>
          <div class="how-cta__actions">
            <a class="vc-btn vc-btn-primary vc-btn-lg" [href]="signupUrl('pl-hub', 'free-pilot')">{{ t.t('blog.cta.button') }}</a>
            <p class="vc-cta-note">{{ t.t('blog.cta.note') }}</p>
            <a class="vc-btn vc-btn-ghost vc-btn-lg" routerLink="/how-it-works">{{ t.t('blog.cta.how') }}</a>
          </div>
        </section>
        <p class="blog-row__desc">{{ t.t('hub.next') }}</p>
        <p class="blog-row__desc">{{ t.t('hub.note') }}</p>
      </div>

      <div class="blog-archive__group">
        <header class="blog-archive__head">
          <h2 class="blog-archive__title">{{ t.t('hub.articles') }}</h2>
          <span class="blog-archive__count">{{ posts.length }} {{ t.plural('list.pieces', posts.length) }}</span>
        </header>
        <ol class="blog-archive__list">
          @for (post of posts; track post.slug) {
            <li class="blog-row">
              <a class="blog-row__link" [routerLink]="paths.base + '/' + post.slug">
                <time class="blog-row__date" [attr.datetime]="post.publishedAt">{{ post.publishedAt | date:'mediumDate' }}</time>
                <h3 class="blog-row__title">{{ post.title }}</h3>
                <p class="blog-row__desc">{{ post.description }}</p>
                <span class="blog-row__arrow" aria-hidden="true">→</span>
              </a>
            </li>
          }
        </ol>
      </div>
    </section>
  `,
})
export class PlHubComponent implements OnInit, OnDestroy {
  protected readonly t = inject(TranslationService);
  private readonly seo = inject(SeoService);
  private readonly jsonLd = inject(JsonLdService);
  private readonly data = inject(BLOG_DATA);
  protected readonly posts = this.data.posts;
  protected readonly paths = blogPaths(this.data.lang);
  protected readonly signupUrl = (medium: string, content: string): string => blogSignupUrl(this.data.lang, medium, content);

  // The four prices are the home page's own tier cards (`HOME.pricing.tiers[i].price`: «€149», «€1,099»), printed the Polish way (`EURO_PL`): the amount is the digits of the card's
  // string (the cards hold whole euros; the same step as `priceDigits` in schemas.ts and PILOT_REQUESTS), so no number is written in the Polish map (owner §2) and the English string is not printed as it is.
  private readonly tiers = HOME.pricing.tiers;
  private readonly euro = (price: string): string => EURO_PL.format(Number(price.replace(/\D/g, '')));
  /** The same whole euros in złoty at the fixed rate, rounded to a whole złoty, half up (`Math.round`): 149 → 671, 369 → 1661, 1099 → 4946 (each exactly on a half). */
  private readonly zloty = (price: string): string => PLN_PL.format(Math.round(Number(price.replace(/\D/g, '')) * PLN_PER_EUR));
  protected readonly who = this.t.format('hub.who', { languages: LANDING_LANGUAGES.length });
  protected readonly pricing = this.t.format('hub.pricing', {
    free: this.euro(this.tiers[0].price),
    pilotRequests: PILOT_REQUESTS,
    starter: this.euro(this.tiers[1].price),
    pro: this.euro(this.tiers[2].price),
    enterprise: this.euro(this.tiers[3].price),
  });
  /** TY-FSR-PL-PRICE-ZL: the three paid prices again in złoty, printed in the paragraph of the euro prices. */
  protected readonly pricingPln = this.t.format('hub.pricing.pln', {
    starter: this.zloty(this.tiers[1].price),
    pro: this.zloty(this.tiers[2].price),
    enterprise: this.zloty(this.tiers[3].price),
  });
  /** A sentence with a link in it: the text before and after the slot. */
  protected readonly moreParts = this.t.t('hub.pricing.more').split('{pricingLink}');

  ngOnInit(): void {
    this.seo.apply({
      title: this.t.t('seo.plHub.title'),
      description: this.t.t('seo.plHub.description'),
      path: this.paths.hub,
    });
    this.jsonLd.set('blog', blogLd({
      name: this.t.t('seo.plHub.title'),
      description: this.t.t('seo.plHub.description'),
    }, this.data.lang));
  }

  ngOnDestroy(): void {
    this.jsonLd.remove('blog');
  }
}
