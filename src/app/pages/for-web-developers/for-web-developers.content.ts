// The words of /for-web-developers (TY-FSR-WEBDEV-PAGE): the page for people who build websites for businesses that take bookings.
// Prices, processors, retention, limits and the embed code are the constants of the other pages, never copied as literals here
// (e2e/webdev-page.spec.ts reads these files). The example letter is the plain-text email of the product
// (typelessity packages/api/src/services/email-forwarder.service.ts) for its made-up demo salon (fixtures/demos/glow.json).

import { GDPR, GDPR_DPA_URL } from '../gdpr/gdpr.content';
import { HOME, PILOT_REQUESTS } from '../home/home.content';
import { INSTALL } from '../install/install.content';
import { PRICING_FAQ } from '../pricing/pricing.content';
import { EMBED_SNIPPET } from '../../core/integrations/embed-snippet';

const TERMS_URL = 'https://webappski.com/en/legal/terms-typelessity';
const PILOT = HOME.pricing.tiers[0].price;

/** The cards say what one client's account gets; the «sites» line of a tier would read as one account for several clients (founder 05.12). */
const TIERS = HOME.pricing.tiers.map((tier) => ({ ...tier, bullets: tier.bullets.filter((b) => !/\bsites?\b/i.test(b)) }));

const FAQ_OWN_KEY = PRICING_FAQ[3].a.replace(/^No\. /, '');
const FAQ_SLA = PRICING_FAQ[4].a.slice(0, PRICING_FAQ[4].a.indexOf('. ') + 1);

const EXAMPLE_LETTER = [
  'Subject: New booking request from Glow Studio',
  '',
  'New booking request from Glow Studio',
  '',
  'Collected fields:',
  '  Service: Hair Coloring',
  '  Master: Karolina',
  '  Date: 2026-10-20',
  '  Time: 14:00',
  '  Name: Kasia',
  '  Phone: +48 500 100 200',
  '',
  'Lead ID: 0b6f3c52-8a1d-4e7b-9c2a-5d4e1f7a9b30',
  'Forwarded by Typelessity.',
].join('\n');

export const WEB_DEVELOPERS = {
  kicker: 'For web developers',
  h1: 'Typelessity on the websites you build for clients',
  capsule: `For people who build websites for businesses that take bookings. Typelessity is an AI booking assistant: your client’s customers say what they want to book, by voice or text, and your client gets a booking request by email or, if their booking system has an API, straight into it. Each client site has its own account, in your client’s name, and starts on the Free Pilot: ${PILOT}, up to ${PILOT_REQUESTS} booking requests a month.`,
  price: {
    h2: 'What it costs per client site',
    tiers: TIERS,
    counts: [
      {
        strong: 'One account per client site,',
        text: `in your client’s name; each starts on the Free Pilot, ${PILOT}, up to ${PILOT_REQUESTS} booking requests a month.`,
      },
      {
        strong: 'You configure it for your client:',
        text: 'section 5.3 of the Terms covers configuring and administering Typelessity for another business’s website. Each account has its own sign-in to the Webappski portal. The paid plan is chosen by the number of booking requests that client’s site receives, and is requested under Billing in the portal (invoiced).',
      },
    ],
    link: { label: 'What counts as a booking request, and what happens after the limit', href: '/pricing' },
  },
  get: {
    h2: 'What your client receives',
    lead: 'A booking request by email, with one line for each detail the customer gave. If your client’s booking system has an API, the same details can go to it as JSON (REST) instead.',
    example: 'Example. The text of the email for Glow Studio, a made-up salon from our demos; the lines follow the fields of the site’s config.',
    letterAria: 'Example booking request email',
    letter: EXAMPLE_LETTER,
    sees: 'When the request goes by email, the customer sees “Request Received” and that the business will contact them to confirm.',
    demo: { label: 'See the demo scenarios', href: '/demo' },
  },
  data: {
    h2: 'Data: your client is the controller',
    lead: 'Where you configure and administer Typelessity for a client’s website, your client is the controller of the visitor data, and you make sure your client is bound by the DPA (Terms, section 5.3). Both of you answer to us under the Terms for that account’s use.',
    paragraphs: [
      'Typelessity asks for consent before the chat starts. If the visitor declines, the assistant closes and the rest of the site keeps working.',
      'Typelessity is your client’s processor under the DPA (GDPR Article 28); your client, as the controller, decides the legal basis for the booking process.',
      GDPR.retention.items[1],
    ],
    dpa: { label: 'Read the DPA', href: GDPR_DPA_URL },
    terms: { label: 'Terms, section 5.3', href: TERMS_URL },
    privacy: { label: 'Data & privacy', href: '/gdpr' },
  },
  where: GDPR.where,
  limits: {
    h2: 'What it does not do',
    items: [
      'When the request goes by email, it does not confirm the booking: your client receives a booking request and confirms it with the customer.',
      GDPR.limits.items[0],
      FAQ_OWN_KEY,
      GDPR.limits.items[2],
      FAQ_SLA,
      GDPR.limits.items[1],
      INSTALL.requirements.items[3],
      'Planned for January 2027 (a plan; dates can move): confirmation emails to your customer, and a WordPress plugin.',
    ],
  },
  remove: {
    h2: 'How to take it off a site',
    lead: 'Besides your site’s config in the portal, the code on the page is just these two lines. Delete them, and the chat is gone from the site.',
    snippetAria: 'Embed code, scrolls sideways',
    snippet: EMBED_SNIPPET,
    portal: 'In the Webappski portal, “Disconnect site” disconnects the address from the account. It does not remove the code from the page, and the settings and the key stay.',
    data: 'What happens to the stored booking requests is in the data section above.',
    install: { label: 'How to install it', href: '/install' },
    agents: { label: 'JSON shapes for developers and AI agents', href: '/for-ai-agents' },
  },
  cta: {
    title: 'Start your first client site on the Free Pilot',
    primary: 'Get it free',
    secondary: 'Write to us',
    mailto: 'mailto:info@webappski.com?subject=Typelessity%20for%20a%20client%20site',
  },
} as const;
