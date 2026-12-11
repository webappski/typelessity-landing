// EN — chrome strings used by header/footer.
// Page content (home, how-it-works, pricing, faq, about, for-ai-agents, blog, legal)
// is currently hardcoded in components for English. Translation to ru/de/pl is a content task —
// see TODO(translate) markers in the corresponding *.content.ts and *.component.ts files.

import type { TranslationMap } from './translation.types';

export const EN: TranslationMap = {
  // ── Navigation ──
  'nav.demo': 'Demo',
  'nav.howItWorks': 'How It Works',
  'nav.install': 'Install',
  'nav.pricing': 'Pricing',
  'nav.gdpr': 'Data & privacy',
  'nav.faq': 'FAQ',
  'nav.blog': 'Blog',
  'nav.about': 'About',
  'nav.getStarted': 'Get it free',
  // TY-INSTALL (founder 26.10): said under every «Get it free» that opens the portal; e2e/install-config-first.spec.ts (K3) reads this key.
  'nav.getStartedNote': 'Free account in the Webappski portal → set up your site in simple steps → get your code',

  // ── Footer ──
  'footer.tagline': 'AI conversational booking widget: a chat instead of the booking form. The chat window comes in 25 languages.',
  'footer.product': 'Product',
  'footer.guides': 'Guides',
  'footer.allArticles': 'All articles',
  'footer.company': 'Company',
  'footer.forWebDevelopers': 'For web developers',
  'footer.forAiAgents': 'For AI Agents',
  'footer.contact': 'Contact',
  'footer.privacy': 'Data processing (DPA)',
  'footer.sitePrivacy': 'Privacy notice',
  'footer.terms': 'Terms',
  'footer.security': 'Security',
  'footer.parentBrand': 'A product of Webappski. Sister product: TypelessForm.',

  // ── SEO meta (title is suffixed with " — Typelessity" by SeoService; descriptions ≤155 chars) ──
  'seo.home.title': 'AI booking assistant for your website',
  'seo.home.description': 'Typelessity is an AI booking assistant (a booking widget) for your site: customers say what they want by voice or text; you get a booking request.',
  'seo.demo.title': 'Typelessity demo: from one sentence to a booking request',
  'seo.demo.description': 'Made-up businesses, each with its own booking. For each: what a visitor says, what the chat asks and the request the business receives.',
  'seo.howItWorks.title': 'How Typelessity works: from chat to booking request',
  'seo.howItWorks.description': 'Chat, select, review, send: the AI booking assistant turns one sentence into a booking request; if your booking system has an API, it asks it what is free.',
  'seo.install.title': 'Add an AI booking widget to your website',
  'seo.install.description': 'First your site’s config in the Webappski portal, set up by you; then the code from the Install step. Requests by email or to your system.',
  'seo.pricing.title': 'Pricing: free pilot, then from €149 a month — Typelessity',
  'seo.pricing.description': 'Free Pilot €0 (50 booking requests a month), Starter €149, Pro €369, Enterprise €1,099 a month. Every plan starts with the free pilot.',
  'seo.forWebDevelopers.title': 'Typelessity for web developers: booking chat for clients',
  'seo.forWebDevelopers.description': 'For people who build client websites: an AI booking chat, one account per client site, requests by email or into their system, and the data terms.',
  'seo.faq.title': 'Typelessity FAQ: AI booking widget, pricing, GDPR, setup',
  'seo.faq.description': 'Answers about Typelessity: what it does, AI behaviour, setup, data protection, pricing, security and switching from another booking tool.',
  'seo.gdpr.title': 'Typelessity and GDPR: consent, where data is processed',
  'seo.gdpr.description': 'Consent before the chat. Service and database in the EU, Resend in the US; OpenAI (US) until the switch planned for 28 December 2026, then Google Cloud (EU).',
  'seo.about.title': 'About Typelessity, the AI booking widget by Webappski',
  'seo.about.description': 'Who builds Typelessity, how the booking assistant works and why a chat replaces the booking form.',
  'seo.forAiAgents.title': 'Typelessity for developers and AI agents: JSON shapes',
  'seo.forAiAgents.description': 'The JSON shapes of a Typelessity session and a submitted booking request, for developers and AI agents. The agent endpoint is not built yet.',
  'seo.blog.title': 'Blog: AI booking guides and comparisons',
  'seo.blog.description': 'Articles on booking by chat: how the engine works, how the pilot is priced, and how booking tools differ.',
  // ── Blog: an article and the list (TY-PL-SECTION C3a: the strings of the two components, so the Polish pages can name them in Polish) ──
  'blog.back': 'Back to blog',
  'blog.allPosts': 'All posts',
  'blog.notFound': 'Post not found.',
  'blog.updated': 'Updated',
  'blog.minRead': '{n} min read',
  'blog.cta.title': 'Try it free on your website',
  'blog.cta.button': 'Get it free',
  'blog.cta.note': 'Free account in the Webappski portal → set up your site in simple steps → get your code',
  'blog.cta.how': 'See how it works',
  'list.kicker': 'The Typelessity Journal',
  'list.h1': 'AI booking guides',
  'list.h1.em': 'and comparisons',
  'list.writeups.one': 'writeups',
  'list.writeups.many': 'writeups',
  'list.words.one': 'words',
  'list.words.many': 'words',
  'list.minTotal': 'min total read',
  'list.featured': 'Featured · {category}',
  'list.readComparison': 'Read the comparison',
  'list.min': 'min',
  'list.pieces.one': 'piece',
  'list.pieces.many': 'pieces',
  // The switch to the other language (TY-PL-SECTION): drawn by the English footer, by an English article and by the English shell on a Polish page, so they live here, not in the Polish map (FL-168).
  // The Polish words are marked `lang="pl"` in the markup that prints them.
  'switch.toPl': 'Polski',
  'switch.toEn': 'English',
  'switch.articleToPl': 'Czytaj po polsku',
};
