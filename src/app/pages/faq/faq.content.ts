// FAQ page content (EN), L6. The seven groups of the mock (build.mjs «FAQ»), each linking to the page that has the full
// answer. The answers that were on the site before are kept word for word; the ones about other vendors are gone (the
// one owner of vendor facts is the article best-ai-booking-widgets-2026, L9). Home keeps only its Product preview in
// HOME.faq (L4).
import { LANDING_LANGUAGES } from '../../core/languages/landing-languages';

export interface FaqItem { readonly q: string; readonly a: string }
export interface FaqGroup {
  /** the anchor: #product, #ai-behavior, … */
  readonly id: string;
  readonly title: string;
  /** the page that has the full answer */
  readonly more: { readonly href: string; readonly label: string; readonly external?: true };
  readonly items: readonly FaqItem[];
}

const LANGUAGES_ANSWER = `The chat window comes in 25 languages: ${LANDING_LANGUAGES.map((l) => l.english).join(', ')}. The assistant answers in the language you set for your business. Customers can type or speak their request, and you get the booking request with the details filled in.`;

export const FAQ_GROUPS: readonly FaqGroup[] = [
  {
    id: 'product',
    title: 'Product',
    more: { href: '/how-it-works', label: 'How Typelessity works' },
    items: [
      { q: 'What is Typelessity?',
        a: 'Typelessity is an AI booking assistant, delivered as a booking widget you put on your website. It replaces multi-step booking forms with one natural-language chat, by voice or text, and sends you a booking request. Customers can speak or type in their own language. If your booking system has an API, it also checks what is free.' },
      { q: 'What is a booking widget?',
        a: 'A booking widget is a small piece of code on your website where customers ask for an appointment. Typelessity\'s widget is a chat: customers say what they want, by voice or text, and you get a booking request.' },
      { q: 'Is Typelessity an AI receptionist?',
        a: 'It does the front-desk part of taking a booking: it listens to what the customer wants, asks for what is missing and hands you a booking request. It works on your website, by voice or text, not on the phone: it does not answer calls, WhatsApp or SMS.' },
      { q: 'Does Typelessity replace my booking system?',
        a: 'No. It replaces the booking form, not the backend. Your CRM, calendar and payment processor stay exactly as they are.' },
      { q: 'Does Typelessity work for AI agents (not humans)?',
        a: 'Not through a dedicated endpoint yet. We publish the JSON shapes of a session and a booking on /for-ai-agents. A dedicated /agent endpoint (a synchronous turn-by-turn API with the same field-extraction pipeline) is designed there, but it is not built and has no release date.' },
    ],
  },
  {
    id: 'ai-behavior',
    title: 'AI behavior',
    more: { href: '/how-it-works', label: 'How the AI works' },
    items: [
      { q: 'Which languages does the chat speak?', a: LANGUAGES_ANSWER },
      { q: 'Does Typelessity support voice input?',
        a: 'Yes. Users tap the microphone and speak; the transcription goes through the same extraction as typed text.' },
      { q: 'Does it work on phones?',
        a: 'It adapts to small screens: the chat changes its layout at widths of 520 px and 380 px, and voice recording has its own settings for iPhone and Safari. Customers can type or speak.' },
      { q: 'How accurate is the data extraction?',
        a: 'Typelessity uses OpenAI (currently gpt-6-luna) until the switch planned for 28 December 2026, and Google gemini-3.5-flash-lite on Vertex AI from the switch, with a unified prompt that reads each field\'s aiHint. We have not published a measured extraction accuracy for the current model, so we do not quote one. The model reads the config and fills in the fields from what the visitor wrote; code then checks the values: the shape of an email, phone number, date or time, and the limits and patterns you set. Code-side guards drop any field the configuration does not define, and the visitor verifies the fields, with inline editing, before the booking is sent.' },
      { q: 'What does \'enrichment\' mean?',
        a: 'Enrichment is an API call that triggers when a specific field is filled. For example: when a user asks for brake pads, Typelessity calls GET /mechanics?service=brakes, receives a list of mechanics, and presents them as interactive cards. Each call times out after 10 seconds by default (configurable). Failures are non-fatal — the AI falls back to asking the user directly.' },
      { q: 'How does Typelessity handle corrections?',
        a: 'If a user changes a previously filled field, the system detects the correction (the model signals it via a "correction" key), then walks the dependency graph and clears any downstream fields that depended on the changed value. Destructive cascades show a confirmation: "Changing X will also clear Y, Z. Proceed?"' },
      { q: 'What is the per-turn latency?',
        a: 'We have not measured it on the current model, so we do not quote a number. One model call reads each message. An extra call can run when the visitor names a choice that has no exact match in a list fetched from your system, or when such a list comes back empty, which adds time.' },
      { q: 'Will conversational booking convert better than my current form?',
        a: 'Head-to-head A/B testing is the only honest answer. Typelessity does not include A/B testing tooling — to measure lift, run the widget and your existing form side by side with your own analytics. We do not publish a hero conversion-lift number on this site because every claim of that shape we have seen in the AI-booking space is either uncited or based on a study with assumptions that do not transfer.' },
    ],
  },
  {
    id: 'integration',
    title: 'Integration',
    more: { href: '/install', label: 'Install steps' },
    items: [
      { q: 'Does it connect to Booksy, Google Calendar or Calendly?',
        a: 'Not with a ready-made connector yet. If your booking system has an API, your web developer connects it through a REST endpoint. If not, every booking request reaches you by email.' },
      { q: 'How long does integration take?',
        a: 'We have not measured a typical setup time, so we do not quote one. Setup starts with your site’s config in the Webappski portal: a wizard you complete yourself; if a step is unclear, ask our team (write to us on /install). The embed code comes from the Install step at the end.' },
      { q: 'Can I self-host Typelessity?',
        a: 'No. Typelessity is a hosted service: the service runs on Vercel in Frankfurt and the database on Supabase in Ireland, and there is no on-premise or self-hosted build. The widget is a Lit web component and the API is a Next.js service; conversations are understood by a language model called through our own account.' },
      { q: 'How does the widget submit to my backend?',
        a: 'From our server, not from the visitor\'s browser, in one of two ways: (a) your endpoint — we send the extracted fields as JSON, shaped by the field mapping in your config, with the headers you set (for example an API key) plus X-Idempotency-Key and X-Request-ID; (b) email — the request goes to the address you set. There is no HMAC signature.' },
      { q: 'What is the JSON shape of a submitted booking?',
        a: 'Your endpoint receives the extracted fields as JSON, shaped by the field mapping in your config; a field you did not map is sent under its own id. There is no separate booking envelope and no schemaVersion field.' },
      { q: 'Can I customize the AI prompt itself?',
        a: 'You customize via `aiHint` per field — a short instruction telling the model what each field means semantically. The system prompt is single, unified, and not editable per tenant; that\'s the architectural guarantee behind the anti-hallucination guards.' },
      { q: 'What happens if an enrichment API call fails?',
        a: 'Non-fatal. Each enrichment times out after 10 seconds by default (configurable). On failure the widget shows "Failed to load data" with a Retry button and the conversation goes on; a failed enrichment is retried on later turns, up to 3 attempts. Errors are logged on our side.' },
      { q: 'How do I test the integration before going live?',
        a: 'Before you publish, the Webappski portal lets you try the widget as a customer. There is no separate test tenant and no synthetic test data: to check field mapping and delivery without touching production, point the booking endpoint at a test URL of your own first, then switch it to your production URL.' },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy',
    more: { href: '/gdpr', label: 'Data & privacy' },
    items: [
      { q: 'How does Typelessity handle GDPR?',
        a: 'You are the controller and Typelessity is your processor under a DPA. The widget asks every visitor for consent before the chat starts; the service and database run in the EU; until the switch planned for 28 December 2026, OpenAI processes the conversation in the US under OpenAI’s data processing addendum (SCCs or an EU adequacy decision), and from the switch Google Cloud processes it in the EU through Vertex AI (Google’s terms also allow other countries); Resend under the EU–US Data Privacy Framework and the 2021 SCCs.' },
      { q: 'Do you provide a DPA (Data Processing Agreement)?',
        a: 'Yes. Publishing a configuration is refused until the Typelessity DPA has been accepted in the Webappski portal.' },
      { q: 'Which sub-processors does Typelessity use?',
        a: 'The current list is Appendix B of the Typelessity DPA, published at /legal/sub-processors: Vercel (hosting, EU — Frankfurt), Supabase (database, EU — AWS Ireland), OpenAI (conversation understanding and speech-to-text, until the switch planned for 28 December 2026), Google Cloud Poland through Vertex AI (the same, from the switch; added by the AI Provider Addendum) and Resend (delivery of request emails). Each entry names the contracting entity, where the data is processed and the transfer mechanism. Changes are notified at least 30 days in advance.' },
      { q: 'How do I handle right-to-erasure (GDPR Article 17) requests?',
        a: 'Send a written instruction to info@webappski.com naming the conversation. We erase the conversation and its messages and strip the personal content from its delivery record, leaving a skeleton with no visitor data (status and timing) so you keep proof of what was delivered. A copy already delivered to your own mailbox or system is yours to delete. Requests covering more than one conversation are handled within 10 working days.' },
      { q: 'Is Typelessity certified for US healthcare (HIPAA)?',
        a: 'No, and we do not target healthcare. The Typelessity DPA does not allow health data (special-category data under GDPR Article 9), so booking medical care is not a supported use case, in the US or in the EU. There is no HIPAA attestation and no BAA.' },
    ],
  },
  {
    id: 'pricing',
    title: 'Pricing',
    more: { href: '/pricing', label: 'See the plans' },
    items: [
      { q: 'How much does Typelessity cost?',
        a: 'Free Pilot €0 (50 booking requests a month), Starter €149 a month, Pro €369 a month, Enterprise €1,099 a month. Support is by email on every plan.' },
    ],
  },
  {
    id: 'security',
    title: 'Security',
    more: { href: '/legal/security', label: 'Security details' },
    items: [
      { q: 'Is stored data encrypted?',
        a: 'Stored integration secrets, such as the headers of your endpoint, are encrypted with AES-256-GCM.' },
      { q: 'Where is conversation data physically stored?',
        a: 'Our own storage is in the EU. The service’s functions run on Vercel in Frankfurt (fra1) and the database is Supabase on AWS in Ireland (eu-west-1); Vercel’s network receives each request at the point nearest the visitor. Resend (delivery of request emails) processes in the United States under the EU–US Data Privacy Framework and the 2021 SCCs. Until the switch planned for 28 December 2026, OpenAI (conversation understanding and speech-to-text) processes in the United States under OpenAI’s data processing addendum (Standard Contractual Clauses or an EU adequacy decision); from the switch, Google Cloud Poland does the same through Vertex AI in the European Union, and Google’s terms also allow processing in other countries; there is no transfer between Webappski and Google Cloud Poland, and the transfers Google itself makes rest on the EU–US Data Privacy Framework for the United States and on Standard Contractual Clauses for other countries. Appendix B of the Typelessity DPA and its AI Provider Addendum name each one.' },
      { q: 'How long is conversation data retained?',
        a: 'An abandoned conversation — no delivery record and no activity for 24 hours — is removed by a job that runs once a night, so it is gone within 48 hours of the visitor\'s last message. A conversation that produced a delivery record — a booking request, an emailed request, or a failed or cancelled attempt — has no automatic expiry: it is kept until the business erases it. The record that the visitor consented, with their IP address and browser, is kept for 3 years and then deleted by the same nightly job. We never save voice audio; until the switch planned for 28 December 2026 it exists only while it is being transcribed, and from the switch Google may keep it in its cache for up to 24 hours, or for up to 90 days if its automated safety checks flag the request.' },
      { q: 'Is the AI provider training on my customer conversations?',
        a: 'No. OpenAI does not use data sent to its API to train its models unless the account opts in, and ours has not; Google does not train its models on what it receives without the customer’s permission, and Webappski gives none. OpenAI keeps conversation text for up to 30 days to check for abuse, longer only where the law requires it or to protect its service or others from harm. From the switch planned for 28 December 2026, Google may keep what it receives in its cache for up to 24 hours, and a request its automated safety checks flag for up to 90 days. The Typelessity DPA also forbids us from using conversation content to train any AI model, ours or anyone else\'s.' },
      { q: 'What is the breach notification process?',
        a: 'We notify the business without undue delay and in any event within 48 hours of becoming aware of a personal data breach, add details in phases as they are established, and help the business meet its own 72-hour deadline to the supervisory authority. Security reports: info@webappski.com.' },
    ],
  },
  {
    id: 'competitor-migration',
    title: 'Competitor migration',
    more: { href: '/blog/best-ai-booking-widgets-2026', label: 'Compare booking tools' },
    items: [
      { q: 'We use Calendly today — how do we migrate?',
        a: 'Keep Calendly for the slot pick if you like. Typelessity does not connect to Calendly by itself: it collects the request on your site and emails it to you, or sends it to your booking system’s API.' },
    ],
  },
] as const;

export const FAQ_COUNT = FAQ_GROUPS.reduce((n, g) => n + g.items.length, 0);
