import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../../i18n/translation.service';
import { switchTarget } from '../../lib/lang';

const CURRENT_YEAR = new Date().getFullYear();

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  protected readonly t = inject(TranslationService);
  protected readonly year = CURRENT_YEAR;
  // The line of the language switch: the twin the page names (the same list as its hreflang records), else the entrance of the other language. The labels are strings of the shell (EN map), set in their own language.
  protected readonly switchLink = computed(() => {
    const { lang, path } = switchTarget(this.t.lang(), this.t.pageAlternates());
    return { lang, path, label: this.t.t(lang === 'pl' ? 'switch.toPl' : 'switch.toEn') };
  });
}
