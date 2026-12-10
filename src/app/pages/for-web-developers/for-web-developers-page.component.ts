import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../../i18n/translation.service';
import { SeoService } from '../../core/seo/seo.service';
import { zlotySlots } from '../../lib/zloty';
import { NameMarkPipe } from '../../shared/name-mark.pipe';
import { HOME } from '../home/home.content';
import { WEB_DEVELOPERS_PAGE } from './for-web-developers.page';

@Component({
  selector: 'app-for-web-developers-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NameMarkPipe],
  styleUrl: './for-web-developers-page.component.scss',
  template: `
    <section class="vc-wrap gdpr-hero">
      <div class="vc-kicker"><span class="vc-kicker-bar"></span>{{ c.kicker }}</div>
      <h1 [innerHTML]="c.h1 | nameMark"></h1>
      <p class="vc-section-sub" [innerHTML]="c.capsule | nameMark"></p>
    </section>

    <section class="vc-wrap gdpr-block">
      <h2 [innerHTML]="c.price.h2 | nameMark"></h2>
      <div class="home-tiers">
        @for (tier of c.price.tiers; track tier.name) {
          <article class="tier">
            <div class="tier__name">{{ tier.name }}</div>
            <div class="tier__price">{{ tier.price }}@if (hasPeriod(tier)) { <span class="tier__period">{{ tier.period }}</span> }</div>
            <div class="tier__sub" [innerHTML]="tier.sub | nameMark"></div>
            <ul class="tier__bullets">
              @for (b of tier.bullets; track b) { <li>{{ b }}</li> }
            </ul>
          </article>
        }
      </div>
      @if (zlotyLine) {
        <p class="gdpr-note" data-zloty>{{ zlotyLine }}</p>
      }
      @for (line of c.price.counts; track line.strong) {
        <p class="gdpr-note"><strong>{{ line.strong }}</strong>&ngsp;<span [innerHTML]="line.text | nameMark"></span></p>
      }
      <p class="gdpr-note"><a [routerLink]="c.price.link.href">{{ c.price.link.label }} →</a></p>
    </section>

    <section class="vc-wrap gdpr-block">
      <h2>{{ c.get.h2 }}</h2>
      <p class="gdpr-p gdpr-p--lead">{{ c.get.lead }}</p>
      <p class="gdpr-note">{{ c.get.example }}</p>
      <pre class="install-code install-code--wrap" role="region" [attr.aria-label]="c.get.letterAria">{{ c.get.letter }}</pre>
      <p class="gdpr-p">{{ c.get.sees }}</p>
      <ul class="gdpr-links">
        <li><a [routerLink]="c.get.demo.href">{{ c.get.demo.label }} →</a></li>
      </ul>
    </section>

    <section class="vc-wrap gdpr-block">
      <h2>{{ c.data.h2 }}</h2>
      <p class="gdpr-p gdpr-p--lead" [innerHTML]="c.data.lead | nameMark"></p>
      @for (p of c.data.paragraphs; track p) { <p class="gdpr-p" [innerHTML]="p | nameMark"></p> }
      <ul class="gdpr-links">
        <li><a [href]="c.data.dpa.href" rel="noopener">{{ c.data.dpa.label }}</a></li>
        <li><a [href]="c.data.terms.href" rel="noopener" [innerHTML]="c.data.terms.label | nameMark"></a></li>
        <li><a [routerLink]="c.data.privacy.href">{{ c.data.privacy.label }}</a></li>
      </ul>
    </section>

    <section class="vc-wrap gdpr-block">
      <h2>{{ c.where.h2 }}</h2>
      <table class="gdpr-table">
        <thead>
          <tr>@for (h of c.where.head; track h) { <th scope="col">{{ h }}</th> }</tr>
        </thead>
        <tbody>
          @for (row of c.where.rows; track row[0]) {
            <tr>
              @for (cell of row; track $index) { <td [attr.data-label]="c.where.head[$index]">{{ cell }}</td> }
            </tr>
          }
        </tbody>
      </table>
      <p class="gdpr-note" [innerHTML]="c.where.note | nameMark"></p>
    </section>

    <section class="vc-wrap gdpr-block">
      <h2 [innerHTML]="c.limits.h2 | nameMark"></h2>
      <ul class="gdpr-list">
        @for (item of c.limits.items; track item) { <li [innerHTML]="item | nameMark"></li> }
      </ul>
    </section>

    <section class="vc-wrap gdpr-block">
      <h2 [innerHTML]="c.remove.h2 | nameMark"></h2>
      <p class="gdpr-p gdpr-p--lead">{{ c.remove.lead }}</p>
      <pre class="install-code" tabindex="0" role="region" [attr.aria-label]="c.remove.snippetAria">{{ c.remove.snippet }}</pre>
      <p class="gdpr-p">{{ c.remove.portal }}</p>
      <p class="gdpr-p">{{ c.remove.data }}</p>
      <ul class="gdpr-links">
        <li><a [routerLink]="c.remove.install.href">{{ c.remove.install.label }}</a></li>
        <li><a [routerLink]="c.remove.agents.href">{{ c.remove.agents.label }}</a></li>
      </ul>
    </section>

    <section class="vc-wrap how-cta">
      <h2>{{ c.cta.title }}</h2>
      <div class="how-cta__actions">
        <a class="vc-btn vc-btn-primary vc-btn-lg" [href]="signupUrl">{{ c.cta.primary }}</a>
        <p class="vc-cta-note">{{ t.t(page.ctaNoteKey) }}</p>
        <a class="vc-btn vc-btn-ghost vc-btn-lg" [href]="c.cta.mailto">{{ c.cta.secondary }}</a>
      </div>
    </section>
  `,
})
export class ForWebDevelopersPageComponent implements OnInit {
  protected readonly t = inject(TranslationService);
  private readonly seo = inject(SeoService);
  protected readonly page = inject(WEB_DEVELOPERS_PAGE);
  protected readonly c = this.page.content;
  protected readonly signupUrl = this.page.signupUrl;
  /** Z1 (founder 2026-12-06, «для ПОЛЯКОВ … просто напиши для них сумму в польских злотых»): the line of the hub /pl, the same key and the same calculation (lib/zloty.ts), under the prices of the Polish page. */
  protected readonly zlotyLine = this.page.zlotyKey ? this.t.format(this.page.zlotyKey, zlotySlots(HOME.pricing.tiers)) : '';
  /** «/ month» is drawn for the paid tiers only, as on /pricing */
  protected readonly hasPeriod = (tier: object): tier is { period: string } => 'period' in tier;

  ngOnInit(): void {
    this.seo.apply({
      title: this.t.t('seo.forWebDevelopers.title'),
      description: this.t.t('seo.forWebDevelopers.description'),
      path: this.page.path,
      titleHasBrand: true,
    });
  }
}
