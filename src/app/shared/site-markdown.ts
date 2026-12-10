import type { Provider } from '@angular/core';
import { MARKED_OPTIONS, provideMarkdown } from 'ngx-markdown';
import { buildRenderer } from './site-markdown-renderer';

/**
 * The markdown setup of the pages that render markdown: articles (/blog/:slug), /privacy and the /legal/* pages.
 *
 * L15 (2026-10-21): these providers used to sit in the root app.config.ts, so ngx-markdown and marked (≈55 KB of JS before
 * compression) were a static import of the app and every page, `/` included, preloaded their chunk. Now each of the three page
 * components lists `provideSiteMarkdown()` in its own `providers`, so the library is bundled with those lazy pages only.
 * `provideMarkdown` returns plain providers (ngx-markdown 21), which a component may carry.
 *
 * Custom marked renderer:
 *  - Wraps tables in a scroll container with the original `<table>`.
 *  - Stamps each `<td>` with `data-label` carrying its column-header text,
 *    enabling a CSS-only mobile card layout where each row stacks as a
 *    labelled key-value list (no horizontal scroll needed below 720px).
 *
 * The TL;DR styling is handled by a positional CSS selector
 * (`.blog-post__body markdown > p:first-of-type`) — no renderer state needed.
 */
export function provideSiteMarkdown(): Provider[] {
  return provideMarkdown({
    markedOptions: {
      provide: MARKED_OPTIONS,
      useFactory: () => ({
        renderer: buildRenderer(),
        gfm: true,
        breaks: false,
      }),
    },
  }) as Provider[];
}
