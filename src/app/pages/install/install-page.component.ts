import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../../i18n/translation.service';
import { SeoService } from '../../core/seo/seo.service';
import { EMBED_SNIPPET, WIDGET_CSP } from '../../core/integrations/embed-snippet';
import { ContactFormComponent } from '../../shared/contact-form/contact-form.component';
import { pilotSignupUrl } from '../home/home.content';
import { INSTALL } from './install.content';
import { NameMarkPipe } from '../../shared/name-mark.pipe';

@Component({
  selector: 'app-install-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ContactFormComponent, RouterLink, NameMarkPipe],
  styleUrl: './install-page.component.scss',
  template: `
    <section class="vc-wrap install-hero">
      <div class="vc-kicker"><span class="vc-kicker-bar"></span>{{ c.kicker }}</div>
      <h1 [innerHTML]="c.h1 | nameMark"></h1>
      <p class="vc-section-sub">{{ c.capsule }}</p>
    </section>

    <section id="config-first" class="vc-wrap install-block">
      <h2>{{ c.configFirst.h2 }}</h2>
      <p class="install-p">{{ c.configFirst.lead }}</p>
      <div class="install-config">
        <div class="install-config__way">
          <h3>{{ c.configFirst.self.h3 }}</h3>
          <p class="install-p" [innerHTML]="c.configFirst.self.b | nameMark"></p>
          <a class="vc-btn vc-btn-primary vc-btn-lg" [href]="signupUrl('install', 'config-first')">{{ c.configFirst.self.cta }}</a>
          <p class="vc-cta-note">{{ t.t('nav.getStartedNote') }}</p>
        </div>
        <div class="install-config__way">
          <h3>{{ c.configFirst.withUs.h3 }}</h3>
          <p class="install-p">{{ c.configFirst.withUs.b }}</p>
          <a class="vc-btn vc-btn-ghost vc-btn-lg" routerLink="/install" fragment="setup-with-us">{{ c.configFirst.withUs.cta }}<span aria-hidden="true"> ↓</span></a>
        </div>
      </div>
    </section>

    <section class="vc-wrap install-block">
      <h2>{{ c.requirements.h2 }}</h2>
      <ul class="install-list">
        @for (item of c.requirements.items; track item) { <li>{{ item }}</li> }
      </ul>
    </section>

    <section class="vc-wrap install-block">
      <h2>{{ c.stepsH2 }}</h2>
      <ol class="install-steps">
        @for (s of c.steps; track s.h; let i = $index) {
          <li class="install-step">
            <span class="install-step__n" aria-hidden="true">{{ i + 1 }}</span>
            <h3 class="install-step__h">{{ s.h }}</h3>
            <p class="install-step__b">@if (s.link) { <a [href]="signupUrl('install', 'step-1')">{{ s.link }}</a>. } {{ s.b }}</p>
          </li>
        }
      </ol>
    </section>

    <section id="embed" class="vc-wrap install-block">
      <h2>{{ c.embed.h2 }}</h2>
      <p class="install-p">{{ c.embed.lead }}</p>
      <p class="install-p">{{ c.embed.parts.intro }} <code>{{ c.embed.parts.script }}</code> {{ c.embed.parts.afterScript }} <code>{{ c.embed.parts.element }}</code> {{ c.embed.parts.afterElement }} <code>{{ c.embed.parts.attribute }}</code>{{ c.embed.parts.outro }}</p>
      <ul class="install-list">
        @for (item of c.embed.list; track item) { <li>{{ item }}</li> }
      </ul>
      <p class="install-p">{{ c.embed.button }}</p>
      <p class="install-p"><a [routerLink]="c.embed.article.href">{{ c.embed.article.label }}</a></p>
      <p class="install-p"><a [routerLink]="c.embed.demo.href">{{ c.embed.demo.label }}</a></p>
    </section>

    <section class="vc-wrap install-block">
      <h2>{{ c.code.h2 }}</h2>
      <p class="install-p">{{ c.code.note }}</p>
      <pre class="install-code" tabindex="0" role="region" aria-label="Embed code, scrolls sideways">{{ embedSnippet }}</pre>
    </section>

    <section class="vc-wrap install-block">
      <h2>{{ c.where.h2 }}</h2>
      <h3>{{ c.where.email.h3 }}</h3>
      @for (p of c.where.email.b; track p) { <p class="install-p">{{ p }}</p> }
      <h3>{{ c.where.rest.h3 }}</h3>
      @for (p of c.where.rest.b; track p) { <p class="install-p">{{ p }}</p> }
      <pre class="install-code" tabindex="0" role="region" aria-label="Example request body, scrolls sideways">{{ c.where.rest.example }}</pre>
    </section>

    <section class="vc-wrap install-block">
      <h2>{{ c.sees.h2 }}</h2>
      <p class="install-p">{{ c.sees.b }}</p>
    </section>

    <section class="vc-wrap install-block">
      <h2>{{ c.csp.h2 }}</h2>
      <p class="install-p">{{ c.csp.b }}</p>
      <pre class="install-code" tabindex="0" role="region" aria-label="Content-Security-Policy to allow, scrolls sideways">{{ cspText }}</pre>
      <p class="install-p">{{ c.csp.why }}</p>
      <p class="install-p">{{ c.csp.permissions }}</p>
      <pre class="install-code" tabindex="0" role="region" aria-label="Permissions-Policy header, scrolls sideways">{{ c.csp.permissionsValue }}</pre>
    </section>

    <section id="setup-with-us" class="vc-wrap install-form">
      <header class="vc-section-h">
        <div class="vc-kicker"><span class="vc-kicker-bar"></span>{{ c.form.kicker }}</div>
        <h2>{{ c.form.h2 }}</h2>
        <p class="vc-section-sub">{{ c.form.sub }}</p>
      </header>
      <app-contact-form />
    </section>

    <section class="vc-wrap how-cta">
      <h2>{{ c.cta.title }}</h2>
      <div class="how-cta__actions">
        <a class="vc-btn vc-btn-primary vc-btn-lg" [href]="signupUrl('install', 'free-pilot')">{{ c.cta.primary }}</a>
        <p class="vc-cta-note">{{ t.t('nav.getStartedNote') }}</p>
        <a class="vc-btn vc-btn-ghost vc-btn-lg" routerLink="/how-it-works">{{ c.cta.secondary }}</a>
      </div>
    </section>
  `,
})
export class InstallPageComponent implements OnInit {
  protected readonly t = inject(TranslationService);
  private readonly seo = inject(SeoService);
  protected readonly c = INSTALL;
  protected readonly signupUrl = pilotSignupUrl;
  protected readonly embedSnippet = EMBED_SNIPPET;
  protected readonly cspText = WIDGET_CSP.map((l) => `${l.directive} ${l.source}`).join('\n');

  ngOnInit(): void {
    this.seo.apply({
      title: this.t.t('seo.install.title'),
      description: this.t.t('seo.install.description'),
      path: '/install',
    });
  }
}
