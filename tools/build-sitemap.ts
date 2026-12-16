// Build-time: generate sitemap.xml after `ng build`.
// Reads the blog manifest, emits to dist/<project>/browser/.
//
// Every <lastmod> is a literal in this file, the date of the prices page or of the privacy notice (PRICING_LAST_UPDATED, PRIVACY_LAST_UPDATED, which those pages also print) or an article's own date. The generator reads no clock, no
// git and no file time: a lastmod that moves with the build tells a crawler nothing (Google, «Build and
// submit a sitemap»: use it for the date of the last significant update, and only if accurate), and the
// clone Vercel builds from has no full history. <changefreq> and <priority> are ignored by Google and
// are not written. The pure functions are exported for e2e/sitemap-generator.spec.ts; the file is written
// only when this module is run as a script.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BLOG_POSTS } from '../src/app/lib/blog-manifest.generated';
import { BLOG_POSTS_PL } from '../src/app/lib/blog-manifest.pl.generated';
import { PRICING_LAST_UPDATED } from '../src/app/pages/pricing/pricing.content';
import { PRIVACY_LAST_UPDATED } from '../src/app/pages/privacy/privacy.content';

const ROOT = new URL('..', import.meta.url).pathname;
const SITE = 'https://typelessity.com';

interface Url {
  path: string;
  lastmod: string;
}

// Each date is the later of two commit dates, read once when the date is set (not at build time):
//   git log -1 --format=%cs -- src/app/pages/<page>/
//   git log -1 --format=%cs -G"'seo\.<key>\." -- src/app/i18n/translations.en.ts   (title and description)
// A page rewritten by a later task sets its own date in that task. e2e/sitemap-contract.spec.ts fails
// when a date is earlier than the result of these two commands, read past the commits of MARKUP_ONLY in that spec (an edit that changed the markup and no visible text, with its proof).
const STATIC_PATHS: Url[] = [
  // L11 (2026-10-20): the home page has one block for «any business that takes bookings»; L4 (2026-10-20): it was rebuilt (title, description, H1, the demo, six questions of /faq).
  // L12 (2026-10-21): the promo card is wrapped in data-nosnippet, the product node prints the four prices with their month.
  // L17 (2026-10-22): the language row of the demo and its tooltip, the Webappski strip after the demo (text by the visitor's source), the fallback font Montserrat Fallback.
  // TY-INSTALL (2026-10-27): the stat «2 lines of code» became «2 ways to set up the config»; the note above the code in the band; the line under «Get it free»; the feature line of the markup says the embed comes after the config.
  // TYL-NO-SETUP-FOR-YOU-COPY (2026-11-15): the stat «2 ways to set up the config» became «Config first»: you set it up, our team helps if you ask.
  // TYL-MODEL-LUNA-TEXT (2026-11-18): the faq answers and the mock config of the hero demo name the model the product runs on now.
  // TY-PRICE-CUT (2026-11-25): the answer about the price names the four tiers: Free Pilot €0, Starter €149, Pro €369, Enterprise €1,099 a month (no «from»). Home page date fell behind by the commit c48fe98; raised again here (D7).
  // TYL-VIDEO-COMPARE (2026-12-03): the block with the comparison video under the three steps (a still of this site, the YouTube player after a press).
  // TYL-OVERVIEW-ARTICLE (2026-12-05): the player of the home page takes its video from the register of the articles' videos.
  // TY-FSR-WEBDEV-PAGE (2026-12-05): the sign-up address of the page folder takes its source as an argument; «For web developers» in the footer.
  // TYL-VIDEO-UP (2026-12-06): the comparison video moved from under the three steps to right under the Webappski strip, above «Behind the chat».
  // Q1208-6 (2026-12-09): the «Consent» row of the home content names the EU–US Data Privacy Framework and the 2021 SCCs for Resend (the OpenAI half of the row: TY-DPA-OPENAI-BASIS, below).
  // TY-NO-REGEX-CLAIM (2026-12-09): the date moved through the files the home page also reads, not through its own folder: the FAQ answers (faq.content.ts) and the steps of /how-it-works (how-it-works.content.ts) say what the model does and what code checks, with no «no regex».
  // TY-DPA-OPENAI-BASIS (2026-12-09): the «Consent» row and the Infrastructure block of the home content say that OpenAI processes under OpenAI's data processing addendum (SCCs or an EU adequacy decision), as Appendix B of the Typelessity DPA does; the date was already this day.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/', lastmod: '2026-12-11' },
  // TY-DEMO (2026-10-25): new — four made-up businesses and what a booking looks like on each (what the visitor says, what the widget asks, the request the business gets).
  // TY-INSTALL (2026-10-27): the strip says to set up the config first; the line under «Get it free».
  // TYL-DEMO-LIVE (2026-10-28): every scenario card carries the preview of its demo site and the button «Open the demo site».
  { path: '/demo', lastmod: '2026-10-28' },
  // TY-INSTALL (2026-10-27): «Config first, then the code» with the note above the code; the line under «Get it free»; the feature line of the markup.
  // TYL-F332-CLAIMS (2026-11-15): no «one AI call per turn» and no «sees every field»: one model call reads each message, an extra one can run for a list from your system; the diagram says «Reads each message».
  // TY-NO-REGEX-CLAIM (2026-12-09): the Chat step and the pillar «Config-driven: the model reads, code checks» say that code checks the values the model returns (the shape of an email, phone number, date or time, and the limits and patterns you set); «No regex, no hardcoded patterns, no language switches» and «No hardcoding» are gone.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/how-it-works', lastmod: '2026-12-11' },
  // L14 (2026-10-21): the CSP section says that the current widget asks Google Fonts until its next release; the code blocks scroll with a cue.
  // TY-INSTALL (2026-10-27): the page starts with the config of the site (two ways, the form of /pricing, the note above the code); the description and the lines under «Get it free».
  // TY-F111 (2026-11-05): the owner's email is «New booking request from <brand>», a row is named by the field's label, Reply goes to the customer when the form has one email field.
  // TYL-NO-SETUP-FOR-YOU-COPY (2026-11-15): no «we set it up with you for free»: you set the config up, the card says «Need a hand setting up?» / «Ask our team»; the description and the form line follow.
  // TYL fix-pass (2026-11-26, ad-law AL-1): the privacy notice of the question form names the controller by the NIP, not by a VAT number (the form is on this page and on /pricing; its file is in src/app/shared/, which the date rule D7 does not read, so the literal is raised by hand).
  // TYL-INSTALL-EMBED-SECTION (2026-12-15): the section «How do I embed booking on my website?» between the three steps and the code: the config first, the two parts of the code, where the button stands, what a visitor sees before the config is published.
  // Round 2026-12-16: the sections of /install stop below the sticky header when a link leads to them (scroll-margin).
  { path: '/install', lastmod: '2026-12-16' },
  // L11 (2026-10-20): the select of the question form is a short list of business types, and the SoftwareApplication markup says it adapts to any business.
  // L12 (2026-10-21): the page prints «Page last updated» with the date below; one source (pricing.content.ts) for the line and for this lastmod.
  // TYL fix-pass (2026-11-26, ad-law AL-1): the notice of the question form names the controller by the NIP, not by a VAT number; PRICING_LAST_UPDATED moved with it.
  // TY-FSR-WEBDEV-PAGE (2026-12-05): «/ month» always sits under the price; a second line under the tiers leads to /for-web-developers.
  { path: '/pricing', lastmod: PRICING_LAST_UPDATED },
  // L12 (2026-10-21): the page no longer carries BreadcrumbList (no breadcrumb is shown).
  // TY-INSTALL (2026-10-27): the line under «Get it free» in the closing strip.
  // TY-DPA-OPENAI-BASIS (2026-12-09): the capsule and the «Transfer basis» cell of OpenAI say OpenAI's data processing addendum, Standard Contractual Clauses or an EU adequacy decision (read from Appendix B of the DPA by e2e/gdpr-facts.spec.ts); no «2021 SCCs» for OpenAI.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/gdpr', lastmod: '2026-12-11' },
  // TY-FSR-WEBDEV-PAGE (2026-12-05): new — the page for people who build websites for businesses that take bookings.
  // TY-DPA-OPENAI-BASIS (2026-12-09): the table «Who handles what, and where» (read from /gdpr) has the new basis in the OpenAI row; the Polish file of this folder says the same, so D7 dates the page by this day.
  // TY-DPA-OPENAI-BASIS K4 (2026-12-09): the Polish OpenAI row of the table keeps «o adekwatności» and «w DPA» together with no-break spaces (judge of the Polish locale, PL-1); the date was already this day.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/for-web-developers', lastmod: '2026-12-11' },
  // TY-FSR-WEBDEV-PAGE (2026-12-05): new — the Polish page of /for-web-developers.
  // TYL-RED-FIX (2026-12-06): D7 dates this page by src/app/pages/pl and translations.pl.ts too, which the zloty price line of the Polish hub (TY-FSR-PL-PRICE-ZL) edited on 2026-12-06; the page itself is edited again in the same round.
  // TYL-PL-HUB-CONSENT (2026-12-08): the page itself is not edited; D7 dates it by translations.pl.ts too, which the new keys of the Polish hub (hub.data, hub.note.link) moved.
  // TY-DPA-OPENAI-BASIS (2026-12-09): the OpenAI row of the Polish table says «standardowe klauzule umowne lub decyzja UE o adekwatności w DPA OpenAI» (for-web-developers.content.pl.ts, in the folder D7 reads).
  // TY-DPA-OPENAI-BASIS K4 (2026-12-09): the same row keeps «o adekwatności» and «w DPA» together with no-break spaces (PL-1); the date was already this day.
  // TY-DPA-OPENAI-BASIS K3 (2026-12-10): the page itself is not edited; D7 dates it by translations.pl.ts too, which the data paragraph of the Polish hub (hub.data: OpenAI's addendum for OpenAI, the Data Privacy Framework and the 2021 clauses for Resend) moved.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/pl/dla-tworcow-stron', lastmod: '2026-12-11' },
  // L13 (2026-10-21): new — the notice for a visitor of this website (legal L-2, G-3); a draft for the lawyer. The page prints «Page last updated <date>» with the same constant.
  // TYL fix-pass (2026-11-26, ad-law AL-1): the controller line names the NIP, not a VAT number; PRIVACY_LAST_UPDATED moved with it.
  { path: '/privacy', lastmod: PRIVACY_LAST_UPDATED },
  // L11 (2026-10-20): the definition and the feature list say «any business that takes bookings»; one link fewer.
  // L12 (2026-10-21): no BreadcrumbList; the product node has its four offers; a price line in the list of resources.
  // TY-INSTALL (2026-10-27): the line about /install names the config first; the feature line of the markup.
  // TYL-F332-CLAIMS (2026-11-15): no «a single AI call»; the enrichment timeout line says that the lists a field loads itself are fixed at 10 s.
  // TYL-MODEL-LUNA-TEXT (2026-11-18): extraction_model and the lead name the model the product runs on now.
  // TY-PRICE-CUT (2026-11-25): the price line and the product node name Starter €149, Pro €369, Enterprise €1,099 a month (no «from»).
  // TY-DPA-OPENAI-BASIS (2026-12-09): the data sentence and ai_processing_region say that OpenAI processes under OpenAI's data processing addendum (SCCs or an EU adequacy decision).
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/for-ai-agents', lastmod: '2026-12-11' },
  // L14 (2026-10-21): the answers about retention, the DPA, the network of Vercel and OpenAI's 30 days were corrected.
  // TY-INSTALL (2026-10-27): the answer about setup starts with the config (yourself or with us); the line under «Get it free».
  // TYL-NO-SETUP-FOR-YOU-COPY (2026-11-15): the answer about setup says «ask our team», not «we set it up with you for free».
  // TYL-MODEL-LUNA-TEXT (2026-11-18): the answers about the model and about speed name the model the product runs on now.
  // TY-PRICE-CUT (2026-11-25): the answers about the price name the four tiers: €0, €149, €369, €1,099 a month (no «from»).
  // Q1208-6 (2026-12-09): the answers about GDPR and about where the data is stored name both bases for Resend (the EU–US Data Privacy Framework and the 2021 SCCs); the OpenAI half of those answers: TY-DPA-OPENAI-BASIS, below.
  // TY-NO-REGEX-CLAIM (2026-12-09): the answer about extraction accuracy says GPT fills in the fields and code checks the values; no «never uses hardcoded regex patterns».
  // TY-DPA-OPENAI-BASIS (2026-12-09): the same two answers say that OpenAI processes under OpenAI's data processing addendum (SCCs or an EU adequacy decision); the date was already this day.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/faq', lastmod: '2026-12-11' },
  // TYL-F332-CLAIMS (2026-11-15): «single-call extraction» became «whole-message extraction»; no «one AI call per turn».
  // TY-NO-REGEX-CLAIM (2026-12-09): the value «GPT decides. Code orchestrates.» says the model fills in the fields and code checks the values; no «No regex. No hardcoded patterns.»
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/about', lastmod: '2026-12-11' },
  // L9 (2026-10-20): the h1, the subtitle, the title and description of the list and its Blog markup changed.
  // L12 (2026-10-21): the list no longer carries BreadcrumbList.
  // TY-INSTALL (2026-10-27): the closing strip of an article carries the line under «Get it free» (the folder of the page holds the post component).
  // SEO24-TYL-2 (2026-10-28): the post component answers an unknown slug with the head of the 404 screen (the folder of the page holds the post component).
  // TYL-F332-CLAIMS (2026-11-15): the title and description of the architecture article (the card of the list) changed.
  // TYL-MODEL-LUNA-TEXT (2026-11-18): the tag badge of the architecture article names the model the product runs on now.
  // TY-PL-SECTION (2026-11-25, C3a): the list and the article name their strings by key and draw their data, links and JSON-LD language from the language of the blog (no change on the page).
  // TY-PL-SECTION (2026-11-26, C3b-2b): the article (`blog-post.component.ts`) names its twin in the other language: the switch in its head and the hreflang records, both from one list (an article that exists in both languages under one slug carries the switch and the three hreflang records in each language; an article with no twin carries neither).
  // TYL pairs (2026-11-26): the list names the first pair article (Famulor, English). The date of the list is the day of that change, 2026-11-26, the date it already had: D7 reads the page folder and the seo.blog keys, which that change does not touch.
  // TYL-OVERVIEW-ARTICLE (2026-12-05): a new article, about the overview video.
  // TYL-OVERVIEW-ARTICLE K2 (2026-12-06): the overview article has its player (the register of the videos is filled); D7 dates the list by the blog folder, which changed on 2026-12-06 (it already had, with the table and the section label).
  // TYL-PL-HUB-CONSENT (2026-12-08): the Polish hub component lives in the blog folder (pl-hub.component.ts): its data paragraph and the link to /pl/dla-tworcow-stron; D7 dates the list by that folder.
  // TYL-PL-HUB-CONSENT gap (2026-12-09): the data paragraph of the Polish hub has a space above it (a rule of pl-hub.component.scss, in the same folder); the English list itself is not edited.
  // TYL-PAGE-FREE-WIDGET (2026-12-15): the list gains a card, the article that answers «Is there a free booking widget for my website?» (the article's own date is its updatedAt); the list is dated by that day.
  // Round 2026-12-16: the article above is published on this day.
  { path: '/blog', lastmod: '2026-12-16' },
  // TY-PL-SECTION (2026-11-25): new — the Polish hub: the meaning of the home page in Polish (what it is, three steps, the four prices, the next step) and the list of the Polish articles.
  // TY-PL-SECTION (2026-11-26, C3b-2b): D7 dates the hub by the blog folder too, and the article component changed (see /blog); the hub itself now names its English twin (hreflang).
  // TYL fix-pass (2026-11-26, A1 + B2): the four prices of the hub are printed the Polish way («149 €», «1099 €») and the three paid ones say «netto» (the hub file and translations.pl.ts moved; the literal was already the day of the commit).
  // TYL fix-pass (2026-11-26, A6): one word for the product and one for the account: «widżet» (not «widget») and «portal Webappski» (not «panel») in the strings of the hub (translations.pl.ts).
  // TYL fix-pass (2026-11-26, A10): the title of the Polish article, which the hub lists as a card, no longer says «alternatywa do rezerwacji» (the article is dated by its own file: its updatedAt is not moved, it is not published yet).
  // TYL-OVERVIEW-ARTICLE (2026-12-05): the files of pages/blog/ changed (the register of the videos).
  // TYL-OVERVIEW-ARTICLE K2 (2026-12-06): the same folder changed again (the register is filled), and the hub is dated by it.
  // TYL-PL-HUB-CONSENT (2026-12-08): the hub says that consent comes before the chat and where the data is processed (hub.data, with the link to /gdpr), and its note links /pl/dla-tworcow-stron (hub.note.link); the hub component and translations.pl.ts moved.
  // TYL-PL-HUB-CONSENT gap (2026-12-09): the data paragraph of the hub no longer stands flush under step 3: one rule of pl-hub.component.scss gives it the space the paragraphs of the page keep between them.
  // TY-DPA-OPENAI-BASIS K3 (2026-12-10): the data paragraph of the hub (hub.data, translations.pl.ts) gives OpenAI the basis of OpenAI's data processing addendum (standardowe klauzule umowne lub decyzja UE o adekwatności) and Resend the EU–US Data Privacy Framework and the 2021 clauses, not «2021» for both.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/pl', lastmod: '2026-12-11' },
  // Only /legal/security is a page on this domain. The other legal documents live on
  // webappski.com and are 308-redirected there by vercel.json, so listing them here
  // would advertise redirects as indexable URLs — see src/app/discovery/legal-redirects.spec.ts.
  // L12 (2026-10-21): the page no longer carries BreadcrumbList (no breadcrumb is shown).
  // Q1208-6 (2026-12-09): the Infrastructure section names the EU–US Data Privacy Framework and the 2021 SCCs for Resend (the OpenAI half of the section: TY-DPA-OPENAI-BASIS, below).
  // TY-DPA-OPENAI-BASIS (2026-12-09): the Infrastructure section says that OpenAI processes under OpenAI's data processing addendum (SCCs or an EU adequacy decision); the date was already this day.
  // TYL-GOOGLE-TEXTS (2026-12-11): the sentences that name the AI provider say OpenAI until the switch planned for 28 December 2026 and Google Cloud (Vertex AI, EU) from the switch.
  { path: '/legal/security', lastmod: '2026-12-11' },
];

/** A post's date is its own: the last update, else the day it was published. */
export function lastmodForPost(post: { publishedAt: string; updatedAt?: string }): string {
  return post.updatedAt ?? post.publishedAt;
}

const dynamicPaths = (): Url[] => [
  ...BLOG_POSTS.map((p): Url => ({ path: `/blog/${p.slug}`, lastmod: lastmodForPost(p) })),
  ...BLOG_POSTS_PL.map((p): Url => ({ path: `/pl/blog/${p.slug}`, lastmod: lastmodForPost(p) })),
];

function urlFor(path: string): string {
  return `${SITE}${path === '/' ? '' : path}`;
}

export function buildSitemap(): string {
  const urls = [...STATIC_PATHS, ...dynamicPaths()];
  const items = urls
    .map((u) => `  <url>
    <loc>${urlFor(u.path)}</loc>
    <lastmod>${u.lastmod}</lastmod>
  </url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</urlset>
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const projectName = JSON.parse(
    readFileSync(join(ROOT, 'package.json'), 'utf8'),
  ).name as string;
  const browserDir = join(ROOT, 'dist', projectName, 'browser');

  const xml = buildSitemap();
  const urlCount = STATIC_PATHS.length + BLOG_POSTS.length + BLOG_POSTS_PL.length;
  writeFileSync(join(browserDir, 'sitemap.xml'), xml, 'utf8');

  console.log(`✓ sitemap: ${urlCount} URLs → ${browserDir.replace(ROOT, '')}/sitemap.xml`);
}
