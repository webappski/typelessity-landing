import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';
import { MarkdownComponent } from 'ngx-markdown';
import { provideSiteMarkdown } from '../../shared/site-markdown';
import { TranslationService } from '../../i18n/translation.service';
import { SeoService } from '../../core/seo/seo.service';


// privacy/terms/dpa/sub-processors are 308-redirected to webappski.com at SSR layer (see app.routes.server.ts).
// This component only renders /legal/security at runtime.
export const LEGAL_DOCS = ['security'] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];

interface LegalContent {
  title: string;
  body: string;
}

const LEGAL_TEXT: Record<LegalDoc, LegalContent> = {
  security: {
    title: 'Security',
    body: `## Infrastructure

The service’s functions run on Vercel in the EU (Frankfurt, fra1); Vercel’s network receives each request at the point nearest the visitor. The database is Supabase Postgres in the EU (AWS eu-west-1, Ireland). Resend (delivery of request emails) processes in the United States under the EU–US Data Privacy Framework and the 2021 SCCs. Until the switch planned for 28 December 2026, OpenAI (conversation understanding and speech-to-text) processes in the United States under OpenAI’s data processing addendum (Standard Contractual Clauses or an EU adequacy decision); from the switch, Google Cloud Poland does the same through Vertex AI in the European Union, and Google’s terms also allow processing in other countries. The full list is Appendix B of the [Typelessity DPA](https://webappski.com/en/legal/dpa-typelessity) and its [AI Provider Addendum](https://webappski.com/en/legal/typelessity-ai-provider).

## Encryption

- TLS on every connection the service receives and makes: browser to service, service to database, service to each sub-processor. A booking endpoint must be an https:// URL; plain http:// is refused.
- Database encryption at rest as provided by the database platform. Integration secrets you store carry a second, application-level AES-256-GCM encryption.
- API keys are stored only as hashes; the plaintext key is shown once, at creation.
- A Content-Security-Policy header, HSTS and X-Frame-Options DENY on all pages of this site.

## Access control

- Configurations, conversations and results are isolated per organisation, and every request is authenticated per organisation.
- The administrative consoles of our providers are reachable only by the proprietor, each behind an individual account.

## Backups

- The service runs on the free tiers of its hosting and database providers. On those tiers there are no automatic backups and no point-in-time recovery; what exists is a database export taken by hand.
- Before the widget is first installed live on a customer's site, or before the first invoice — whichever comes first — both platforms move to plans with automatic daily backups.

## Vulnerability management

- Automated tests run on every change; changes that touch a security boundary carry tests verified to fail when the protection is removed.
- Security reports: info@webappski.com.

## Compliance

You are the controller and Typelessity is your processor under the DPA (GDPR Article 28). Who processes what, where and on which transfer basis is on the /gdpr page; the limits above are stated in Appendix A of the Typelessity DPA.

`,
  },
};

@Component({
  selector: 'app-legal-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MarkdownComponent],
  providers: [provideSiteMarkdown()],
  styleUrl: './legal-page.component.scss',
  template: `
    @let c = content();
    <article class="legal vc-wrap">
      <div class="vc-kicker"><span class="vc-kicker-bar"></span>Legal</div>
      <h1>{{ c.title }}</h1>
      <div class="legal__body">
        <markdown [data]="c.body" />
      </div>
      <nav class="legal__nav">
        @for (d of docs; track d) {
          <a [routerLink]="'/legal/' + d" [class.active]="d === doc()">{{ titleOf(d) }}</a>
        }
      </nav>
    </article>
  `,
})
export class LegalPageComponent {
  protected readonly t = inject(TranslationService);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  protected readonly docs = LEGAL_DOCS;
  protected readonly doc = toSignal(
    this.route.paramMap.pipe(map((p) => (LEGAL_DOCS as readonly string[]).includes(p.get('doc') ?? '')
      ? (p.get('doc') as LegalDoc)
      : 'security' as LegalDoc)),
    { initialValue: 'security' as LegalDoc },
  );

  protected readonly content = computed(() => LEGAL_TEXT[this.doc()]);

  constructor() {
    effect(() => {
      const d = this.doc();
      const c = LEGAL_TEXT[d];
      this.seo.apply({
        title: `${c.title} — Legal`,
        description: c.body.split('\n\n')[0].replace(/[*#]/g, '').slice(0, 200),
        path: `/legal/${d}`,
      });
    });
  }

  protected titleOf(d: LegalDoc): string {
    return LEGAL_TEXT[d].title;
  }
}
