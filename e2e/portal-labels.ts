import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

// TYL-PAGE-HOWTO-AI-BOOKINGS (Q1215-4, 2026-12-15): the ONE reader of the screens of the Typelessity setup of the Webappski portal (the cabinet of the owner).
// A page of the landing that says «press "Publish"» or «the screens are Your business, Questions…» holds the words and the order the portal prints; the portal is another repository,
// so the words are READ here, not typed twice. Two pages share this file (the how-to article of Q1215-4, the embed section of /install of Q1215-5): when the portal renames a screen,
// both go red together.
//   TY_PORTAL_ROOT   the clone of the portal (webappka); default ~/Projects/webappka. No clone = a red test with this text, never a skip (as e2e/free-widget-page.spec.ts reads the product).
//   PORTAL_EN_JSON   one file with the English strings: when set, it stands for BOTH readings below (the mutation run of the spec; a copy of the portal is not needed).
//   PORTAL_BRANCH_EN_JSON   with PORTAL_EN_JSON set: another file for the working-tree reading only (the mutation run that makes the two differ).
//   PORTAL_FLOWS_TS  one file with src/app/core/portal/pages/typelessity-setup/setup-flows.ts (the same use).
// Two readings of the strings, on purpose: what the LIVE cabinet prints is the file at `origin/main` of the portal (the live cabinet equals it: the sha of both en.json files was the same on 15.12);
// the working tree is the branch the next release goes from. A label that differs between them is a label the page may not quote until the release is out: the spec goes red, and
// the page is read again against the new screen.

export const PORTAL_ROOT = process.env['TY_PORTAL_ROOT'] ?? join(homedir(), 'Projects', 'webappka');
const EN_JSON = 'public/assets/i18n/en.json';
const FLOWS_TS = 'src/app/core/portal/pages/typelessity-setup/setup-flows.ts';

/**
 * The labels of the cabinet the how-to page may quote, by name → the key of en.json. Only strings that are equal at `origin/main` and in the working tree of the portal belong here.
 * The strings of the screens that the next release rewrites (`preview.successTitle`, `modes.*.when`, `checkPublish.*`, `termsHint`) are not on the list on purpose.
 */
export const STABLE_KEYS = {
  start: 'portal.typelessityOwner.start.cta',
  site: 'portal.typelessitySetup.modes.site.title',
  docs: 'portal.typelessitySetup.modes.ai.title',
  guided: 'portal.typelessitySetup.modes.guided.title',
  brand: 'portal.typelessitySetup.steps.brand',
  fields: 'portal.typelessitySetup.steps.fields',
  backend: 'portal.typelessitySetup.steps.backend',
  messages: 'portal.typelessitySetup.steps.messages',
  email: 'portal.typelessitySetup.backend.modeEmail',
  api: 'portal.typelessitySetup.backend.modeApi',
  review: 'portal.typelessitySetup.review.title',
  tryIt: 'portal.typelessitySetup.tryIt.title',
  publish: 'portal.typelessitySetup.preview.publish',
  embedCode: 'portal.typelessitySetup.preview.embedCode',
  self: 'portal.typelessityOwner.install.self.title',
  other: 'portal.typelessityOwner.install.other.title',
  check: 'portal.typelessityOwner.install.check',
  get: 'portal.typelessityOwner.journey.get.title',
} as const;
export type StableName = keyof typeof STABLE_KEYS;

function gitShow(rel: string): string | undefined {
  try {
    return execFileSync('/usr/bin/git', ['-C', PORTAL_ROOT, 'show', `origin/main:${rel}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch {
    return undefined;
  }
}

function must<T>(v: T | undefined, what: string): T {
  if (v === undefined) throw new Error(`no source of the portal: ${what}; set TY_PORTAL_ROOT (the clone of webappka, default ${join(homedir(), 'Projects', 'webappka')}) or PORTAL_EN_JSON / PORTAL_FLOWS_TS`);
  return v;
}

/** The English strings of the portal as the live cabinet prints them (`origin/main`), or the file named by PORTAL_EN_JSON. */
export function liveStrings(): Record<string, string> {
  const file = process.env['PORTAL_EN_JSON'];
  const src = file !== undefined ? (existsSync(file) ? readFileSync(file, 'utf8') : undefined) : gitShow(EN_JSON);
  return JSON.parse(must(src, file !== undefined ? file : `${PORTAL_ROOT} origin/main:${EN_JSON}`)) as Record<string, string>;
}

/** The English strings in the working tree of the portal (the branch the next release goes from), or the file named by PORTAL_EN_JSON. */
export function branchStrings(): Record<string, string> {
  const p = process.env['PORTAL_BRANCH_EN_JSON'] ?? process.env['PORTAL_EN_JSON'] ?? join(PORTAL_ROOT, EN_JSON);
  return JSON.parse(must(existsSync(p) ? readFileSync(p, 'utf8') : undefined, p)) as Record<string, string>;
}

export interface PortalOrder {
  /** the cards of the choice screen, in the order they stand on it (`CHOICES`): `site`, `paste`, `guided` */
  choices: string[];
  /** the screens the owner fills in on the step-by-step road (`GUIDED_FILL_KEYS`): `brand`, `fields`, `backend`, `messages` */
  guided: string[];
}

/** The order of the cards and of the screens, read from setup-flows.ts at `origin/main` (or PORTAL_FLOWS_TS). */
export function portalOrder(): PortalOrder {
  const file = process.env['PORTAL_FLOWS_TS'];
  const src = must(file !== undefined ? (existsSync(file) ? readFileSync(file, 'utf8') : undefined) : gitShow(FLOWS_TS), file ?? `${PORTAL_ROOT} origin/main:${FLOWS_TS}`);
  const list = (re: RegExp, what: string): string[] => {
    const m = re.exec(src);
    if (!m) throw new Error(`the portal no longer has the shape this reader reads: ${what} in setup-flows.ts`);
    return [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]);
  };
  // the way a card is named in the dictionary (`modes.<key>`): paste is called «ai» there, the address is «site», step by step is «guided»
  if (!/flow === 'paste' \? 'ai' : 'guided'/.test(src) || !/choice === 'site' \? 'site' : modeKey\(choice\)/.test(src)) {
    throw new Error('the portal no longer has the shape this reader reads: modeKey / choiceKey in setup-flows.ts');
  }
  return {
    choices: list(/CHOICES:\s*readonly WayChoice\[\]\s*=\s*\[([^\]]*)\]/, 'CHOICES'),
    guided: list(/GUIDED_FILL_KEYS\s*=\s*\[([^\]]*)\]/, 'GUIDED_FILL_KEYS'),
  };
}

/** The dictionary key of the title of a card of the choice screen: `site` → modes.site, `paste` → modes.ai, `guided` → modes.guided. */
export const choiceTitleKey = (choice: string): string => `portal.typelessitySetup.modes.${choice === 'paste' ? 'ai' : choice}.title`;
/** The dictionary key of the name of a screen of the step-by-step road. */
export const guidedStepKey = (step: string): string => `portal.typelessitySetup.steps.${step}`;

/** The short hash of `origin/main` of the portal, for the diagnostic line of a spec (`unknown` when the file named by an env var stands in for the clone). */
export function portalHead(): string {
  if (process.env['PORTAL_EN_JSON'] !== undefined) return 'file';
  try {
    return execFileSync('/usr/bin/git', ['-C', PORTAL_ROOT, 'log', '-1', '--format=%h', 'origin/main'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}
