import { DOCUMENT, PlatformLocation } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { Router, RoutesRecognized } from '@angular/router';
import { type Alternate, DEFAULT_LANG, type Lang, langOfPath, pluralForm } from '../lib/lang';
import { EN } from './translations.en';
import type { TranslationMap } from './translation.types';

@Injectable({ providedIn: 'root' })
export class TranslationService {
  private readonly doc = inject(DOCUMENT);
  // The language of the address the page was asked at; every navigation after the first sets it again (a client-side step from /pl to /pricing must not keep the Polish one).
  private readonly current = signal<Lang>(langOfPath(inject(PlatformLocation).pathname));
  // The Polish map is NOT imported here: this service is `providedIn: 'root'`, so an import would put every Polish string into the chunk every English page loads (FL-168).
  // The lazy Polish routes hand their map over with `useTable` before their first render; until then, and for every key it lacks, the answer is English.
  private readonly tables = signal<Partial<Record<Lang, TranslationMap>>>({ en: EN });

  constructor() {
    this.setHtmlLang(this.current());
    // `RoutesRecognized` comes before the page component is made, so its template reads the right language from its first render.
    inject(Router).events.subscribe((e) => {
      if (e instanceof RoutesRecognized) this.set(langOfPath(e.urlAfterRedirects));
    });
  }

  /**
   * The hreflang records of the page now shown, written by `SeoService` together with the `<link>` tags of the head; the switch of language in the footer reads them, so the two cannot disagree.
   * It lives here because the footer is in the start chunk and `SeoService` is in the lazy chunks the pages share: an import of `SeoService` into the footer, or a service of its own for one signal,
   * each added to the first load of every page (measured on C4: +0.2 kB for a service of its own, the same class as FL-164 / FL-168).
   */
  readonly pageAlternates = signal<readonly Alternate[]>([]);

  lang(): Lang {
    return this.current();
  }

  /**
   * The language the shell (skip link, header, footer) declares of itself. The shell stays English on a Polish page, and its links lead to English pages, so a screen reader must not read it as Polish
   * (WCAG 3.1.2): on a Polish page the attribute is `en`, on an English page it is absent (the page has it already; `null` removes an attribute bound with `[attr.lang]`).
   */
  shellLang(): Lang | null {
    return this.current() === DEFAULT_LANG ? null : DEFAULT_LANG;
  }

  /** Registers the strings of a language (the Polish routes call it from their environment initializer, which runs before the first component of the route is made). */
  useTable(lang: Lang, table: TranslationMap): void {
    this.tables.update((tables) => ({ ...tables, [lang]: table }));
  }

  /** The string of the current language; a key the Polish map does not have is answered in English, so the shell never shows a raw key. */
  t(key: string): string {
    return this.tOr(key, key);
  }

  /** Like `t`, but a key that neither language has is answered with `fallback`, not with the key (a category the Polish map does not name is shown as the file names it). */
  tOr(key: string, fallback: string): string {
    return this.tables()[this.current()]?.[key] ?? EN[key] ?? fallback;
  }

  /** A string with slots: `format('blog.minRead', { n: 4 })` fills `{n}` in «{n} min read». */
  format(key: string, slots: Record<string, string | number>): string {
    return this.t(key).replace(/\{(\w+)\}/g, (slot, name: string) => (name in slots ? String(slots[name]) : slot));
  }

  /** The counted noun in the form the number takes in the current language: `plural('list.pieces', 3)` is the value of `list.pieces.few` in Polish and of `list.pieces.many` in English. */
  plural(base: string, n: number): string {
    return this.t(`${base}.${pluralForm(this.current(), n)}`);
  }

  private set(lang: Lang): void {
    this.current.set(lang);
    this.setHtmlLang(lang);
  }

  private setHtmlLang(lang: Lang): void {
    const root = this.doc.documentElement;
    if (root) root.setAttribute('lang', lang);
  }
}
