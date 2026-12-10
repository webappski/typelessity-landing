import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { unmarkName } from './name-mark';

// A45 (founder 2026-09-25): typelessity.com sold Enterprise features that neither the code nor
// the contracts back — a 99.9% SLA (terms §2.3 and the DPA say there is none), on-premise and
// self-hosted deployment (no such build exists), an EU data-residency tier (hosting is in the EU
// for every plan, while OpenAI and Resend process in the US), a custom AI provider (the API calls
// OpenAI only), a dedicated manager and a volume discount (nowhere in code or contract). This reads
// what visitors and AI crawlers receive — the prerendered pages, their JSON-LD and the llms files —
// and fails if any of it comes back, and if the truthful line that replaced it is missing.
//
// Run `npm run build` first (it prerenders dist/).

const DIST = new URL('../dist/typelessity-landing/browser/', import.meta.url);

const BANNED: readonly RegExp[] = [
  /99\.9/, /SLA guarantee/i, /on-premise (deployment )?(is )?available/i, /on-premise option/i,
  /self-hosted deployment/i, /EU data residency/i, /data_residency/i, /EU residency tier/i,
  /dedicated (account|success) manager/i, /swapped between OpenAI/i, /Custom AI provider \(Azure/i,
  /volume discount/i, /planned for a future Enterprise/i,
  // A45e (c8 2026-10-03): the pre-launch offer survived in four posts and in /pricing's <title> because this list
  // held phrases, not the offer. e2e/claims-class-guard.spec.ts sweeps the whole dist for the same class; these
  // lines keep it out of every page the TRUTH table below names.
  /Enterprise quote/i, /Custom Enterprise/i, /Enterprise \(custom\)/i, /engineering[- ]supported/i,
  /early[- ]adopters?/i, /\bSLA tier/i, /Pilot \(Free\)/i,
];

// Pages and AI files name the models the engine calls (constants.ts AI.DEFAULT_MODEL, transcribe
// route) and quote no latency or accuracy we have not measured. Blog articles are A45b.
const MODEL_BANNED: readonly RegExp[] = [
  /gpt-4\.1-nano/i, /openai-whisper|OpenAI Whisper|via Whisper|Whisper-based|Whisper, inbound/i,
  /200.800 ?ms/, /p95_latency/, />95%/,
];
const MODEL_CHECKED = new Set(['index.html', 'pricing/index.html', 'faq/index.html', 'for-ai-agents/index.html',
  'how-it-works/index.html', 'llms.txt', 'llms-full.txt']);

// Each surface must still say the truth that replaced the promise — so a wrong path or an empty
// page cannot pass the bans by accident.
const TRUTH: Readonly<Record<string, readonly RegExp[]>> = {
  // The Enterprise card left the home page with the tier grid (L4, D7); its truth («contract terms», €1,099) stays on /pricing below.
  // The home page is still scanned for the banned promises: an empty list of lines, not a missing entry.
  'index.html': [],
  'pricing/index.html': [/<title>Pricing: free pilot, then from €149 a month — Typelessity<\/title>/, /Unlimited sites/, /there is no on-premise or self-hosted build/, /a named contact and other contract terms agreed on request/, /No availability SLA in the standard terms yet; one becomes possible once the hosting plans support it/],
  'faq/index.html': [/no on-premise or self-hosted build/],
  // TYL-MODEL-LUNA-TEXT: «currently <the model>» is not typed here any more — the name of the model is held by gdpr-facts.spec.ts («prints the model»)
  // and by model-and-support-claims.spec.ts, both READ it from the code of the product; a literal here went green on a wrong name after the product moved.
  'for-ai-agents/index.html': [/hosting_region/, /hosted only, no on-premise build/, /gpt-4o-mini-transcribe/],
  'llms.txt': [/hosted only, no on-premise build/, /no availability SLA in the standard terms yet/],
  'llms-full.txt': [/no on-premise or self-hosted build/, /ai_processing_region: US/, /gpt-4o-mini-transcribe/, /No availability SLA in the standard terms yet; one becomes possible once the hosting plans support it/],
  'how-it-works/index.html': [/Reads each message</],
  'gdpr/index.html': [/There is no on-premise or self-hosted build/, /does not allow special-category data/],
  'blog/pricing-ai-products/index.html': [/There is no on-premise or sovereign deployment/, /No availability SLA in the standard terms yet; one becomes possible once the hosting plans support it/],
  // A11 (2026-11-26): the ten-tool text prints the hosting sentence of /gdpr (service and database in the EU; OpenAI under its data processing addendum and Resend in the US, see TY-DPA-OPENAI-BASIS below) and the Pricing line. The first A11 text (dbfc219)
  // made no SLA statement at all, so this support was taken out; the strategist's text frozen at 13:07 says it again, in new words («Where does Typelessity not fit?»): the terms contain no service level
  // agreement, no uptime commitment, no availability credit and no refund for downtime. The support is back on that sentence. English page only: no Polish page is in this list (the Polish article has no
  // counterpart here, the guard reads the English surfaces and the llms files); the promise classes of BANNED still read the page, so a promise cannot come back unseen.
  // TYL phase 3 (ad-law p1 F18, 26.11): the hosting sentence of the ten-tool text names the basis of each processor, as the DPA does (Appendix B: Resend under the EU–US Data Privacy Framework and the 2021 SCCs)
  // TY-DPA-OPENAI-BASIS (09.12): the basis of OpenAI is the one of Appendix B of the Typelessity DPA, OpenAI's data processing addendum (SCCs or an EU adequacy decision); the basis of Resend is unchanged.
  'blog/best-ai-booking-widgets-2026/index.html': [/Service and database run in the EU; OpenAI processes data in the US under OpenAI(?:'|&#39;|’)s data processing addendum \(SCCs or an EU adequacy decision\); Resend under the EU–US Data Privacy Framework and the 2021 SCCs/, /Four published tiers, each starting with the free pilot/,
    /The Typelessity terms contain no service level agreement: no uptime commitment, no availability credit and no refund for downtime\./],
  'blog/best-ai-booking-transfer-services-2026/index.html': [/service and database in the EU; OpenAI processes in the US under OpenAI(?:'|&#39;|’)s data processing addendum \(SCCs or an EU adequacy decision\)/, /Four published tiers, each starting with the free pilot/, /no availability SLA in the standard terms yet/],
  'blog/whisper-vs-webspeech/index.html': [/there is no on-premise or self-hosted build/],
  'blog/best-ai-booking-beauty-salons-2026/index.html': [/Four published tiers, each starting with the free pilot/, /no availability SLA in the standard terms yet/],
  'blog/designing-for-ai-agents/index.html': [/Free Pilot, Starter, Pro, Enterprise \(four published tiers\)/],
};

async function read(path: string): Promise<string> {
  try {
    return await readFile(new URL(path, DIST), 'utf8');
  } catch {
    throw new Error(`dist/${path} missing — run \`npm run build\` before this check.`);
  }
}

for (const [path, truths] of Object.entries(TRUTH)) {
  test(`${path}: no Enterprise promise without code or contract, and the truth in its place`, async () => {
    // TYL-NAME-NOTRANSLATE: the name stands inside its translate mark; the lines of this guard are read without it
    const body = unmarkName(await read(path));
    for (const re of BANNED) assert.doesNotMatch(body, re, `${path} still says ${re}`);
    if (MODEL_CHECKED.has(path)) {
      for (const re of MODEL_BANNED) assert.doesNotMatch(body, re, `${path} still says ${re}`);
    }
    for (const re of truths) assert.match(body, re, `${path} lost the line ${re}`);
  });
}
