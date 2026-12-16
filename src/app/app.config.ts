import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { DOCUMENT, ViewportScroller } from '@angular/common';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideHttpClient, withFetch } from '@angular/common/http';

import { routes } from './app.routes';

// The markdown providers are not here (L15): the three pages that render markdown carry them, src/app/shared/site-markdown.ts.
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withInMemoryScrolling({
        scrollPositionRestoration: 'top',
        anchorScrolling: 'enabled',
      }),
    ),
    // The header is sticky (76 px, 72 on a phone) and the router scrolls to an anchor without it: the section would stand under it.
    provideAppInitializer(() => {
      const doc = inject(DOCUMENT);
      inject(ViewportScroller).setOffset(() => [0, doc.querySelector<HTMLElement>('app-header')?.offsetHeight ?? 0]);
    }),
    provideClientHydration(withEventReplay()),
    provideHttpClient(withFetch()),
  ],
};
