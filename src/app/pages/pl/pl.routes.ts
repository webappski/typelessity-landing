import { registerLocaleData } from '@angular/common';
import localePl from '@angular/common/locales/pl';
import { LOCALE_ID, inject, provideEnvironmentInitializer } from '@angular/core';
import type { Routes } from '@angular/router';
import { PL } from '../../i18n/translations.pl';
import { TranslationService } from '../../i18n/translation.service';
import { PL_BLOG_DATA } from '../../lib/blog-data.pl';
import { BLOG_DATA } from '../blog/blog-data';
import { WEB_DEVELOPERS_PL } from '../for-web-developers/for-web-developers.content.pl';
import { WEB_DEVELOPERS_PAGE, WEB_DEVELOPERS_SIGNUP_URL, type WebDevelopersPage } from '../for-web-developers/for-web-developers.page';

const PL_WEB_DEVELOPERS: WebDevelopersPage = {
  content: WEB_DEVELOPERS_PL,
  path: '/pl/dla-tworcow-stron',
  signupUrl: `${WEB_DEVELOPERS_SIGNUP_URL}&utm_campaign=pl`,
  ctaNoteKey: 'blog.cta.note',
  zlotyKey: 'hub.pricing.pln',
};

/**
 * The Polish routes (TY-PL-SECTION): `/pl` (the hub) and `/pl/blog/:slug`. Loaded lazily from `app.routes.ts` (`loadChildren`), never imported statically, so the Polish strings, the bodies of the
 * Polish articles and the Polish locale data stay out of the chunk every English page loads (P9, FL-168). One parent holds the providers, so both pages get the same environment injector:
 * the Polish articles as `BLOG_DATA`, the Polish `LOCALE_ID` (dates), and the Polish map handed to `TranslationService` before the first component of the route is made (SSR and a client-side step alike).
 */
export const PL_ROUTES: Routes = [
  {
    path: '',
    providers: [
      { provide: BLOG_DATA, useValue: PL_BLOG_DATA },
      { provide: LOCALE_ID, useValue: 'pl' },
      provideEnvironmentInitializer(() => {
        registerLocaleData(localePl);
        inject(TranslationService).useTable('pl', PL);
      }),
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('../blog/pl-hub.component').then((m) => m.PlHubComponent),
      },
      {
        path: 'blog/:slug',
        loadComponent: () => import('../blog/blog-post.component').then((m) => m.BlogPostComponent),
      },
      {
        path: 'dla-tworcow-stron',
        providers: [{ provide: WEB_DEVELOPERS_PAGE, useValue: PL_WEB_DEVELOPERS }],
        loadComponent: () => import('../for-web-developers/for-web-developers-page.component').then((m) => m.ForWebDevelopersPageComponent),
      },
    ],
  },
];
