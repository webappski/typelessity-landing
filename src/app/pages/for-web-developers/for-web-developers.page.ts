// What the one template of the page for web developers is given: the words and the addresses of its language. The English page is the
// default; the Polish route (pages/pl/pl.routes.ts) provides the Polish one, so no Polish word is in a chunk of an English page.

import { InjectionToken } from '@angular/core';
import { pilotSignupUrl } from '../home/home.content';
import { WEB_DEVELOPERS } from './for-web-developers.content';

/** The shape of the English words with their literal strings widened. */
type Wide<T> = T extends string ? string : T extends readonly (infer U)[] ? readonly Wide<U>[] : { readonly [K in keyof T]: Wide<T[K]> };

export interface WebDevelopersPage {
  readonly content: Wide<typeof WEB_DEVELOPERS>;
  readonly path: string;
  readonly signupUrl: string;
  /** The note under the sign-up button: it says that the portal is in English on a page that is not. */
  readonly ctaNoteKey: 'nav.getStartedNote' | 'blog.cta.note';
  /** The Polish page prints the three paid prices in złoty under the cards: the key of the line (the same as on the hub /pl); the English page has none. */
  readonly zlotyKey?: 'hub.pricing.pln';
}

export const WEB_DEVELOPERS_SIGNUP_URL = pilotSignupUrl('for-web-developers', 'free-pilot', 'webdev');

export const WEB_DEVELOPERS_PAGE = new InjectionToken<WebDevelopersPage>('WEB_DEVELOPERS_PAGE', {
  providedIn: 'root',
  factory: () => ({ content: WEB_DEVELOPERS, path: '/for-web-developers', signupUrl: WEB_DEVELOPERS_SIGNUP_URL, ctaNoteKey: 'nav.getStartedNote' }),
});
