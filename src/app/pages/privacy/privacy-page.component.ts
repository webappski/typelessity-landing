import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { MarkdownComponent } from 'ngx-markdown';
import { provideSiteMarkdown } from '../../shared/site-markdown';
import { NameMarkPipe } from '../../shared/name-mark.pipe';
import { SeoService } from '../../core/seo/seo.service';
import { PRIVACY, PRIVACY_LAST_UPDATED } from './privacy.content';

// The notice for a visitor of this website (L13, G-3). The layout is the one of /legal/security (the same kicker, h1 and body styles): a text page,
// no new pattern. The text is in privacy.content.ts and is a draft for the lawyer.
@Component({
  selector: 'app-privacy-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MarkdownComponent, NameMarkPipe],
  providers: [provideSiteMarkdown()],
  styleUrl: '../legal/legal-page.component.scss',
  template: `
    <article class="legal vc-wrap">
      <div class="vc-kicker"><span class="vc-kicker-bar"></span>Legal</div>
      <h1 [innerHTML]="c.title | nameMark"></h1>
      <p class="legal__updated">Page last updated {{ lastUpdated }}</p>
      <div class="legal__body">
        <markdown [data]="c.body" />
      </div>
    </article>
  `,
})
export class PrivacyPageComponent implements OnInit {
  private readonly seo = inject(SeoService);
  protected readonly c = PRIVACY;
  protected readonly lastUpdated = PRIVACY_LAST_UPDATED;

  ngOnInit(): void {
    this.seo.apply({ title: this.c.seoTitle, description: this.c.description, path: this.c.path });
  }
}
