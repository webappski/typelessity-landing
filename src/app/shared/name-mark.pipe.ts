import { Pipe, type PipeTransform } from '@angular/core';
import { escapeHtml, markNameInText } from './name-mark';

/**
 * A plain string shown on a page, with the name marked translate="no": `<p [innerHTML]="text | nameMark"></p>`.
 * The string is escaped first, so it stays text; Angular's sanitizer keeps `translate`. On a flex or grid container put the binding on an inner
 * <span>, so that the mark does not become a flex item.
 */
@Pipe({ name: 'nameMark' })
export class NameMarkPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return markNameInText(escapeHtml(value ?? ''));
  }
}
