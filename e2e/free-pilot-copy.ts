// The words of the Webappski strip of the home page, written out on purpose. They are NOT read from the template or the component: a spec that took its
// expected text from the code it checks would agree with whatever the code says.
//
// Source of the wording: L17 brief D4.2 (webappski-ops pending-review/2026-10-22/L17-mocks/designer-brief-L17.md). State b is the text of typelessform.com
// (typelessform/e2e/free-pilot-copy.ts, rev. 10 §3) byte for byte. State a is that text with «Typelessity» for «TypelessForm» (founder 22.10): the two
// products' a are different on purpose, so this file is no longer a copy of the TypelessForm one (the old line saying the push gate counts it in both repos is
// gone; no such gate was found in either repo, L17 point A). The template writes U+00A0 before the dash and between «name» and the last word; the strings here use plain
// spaces and every comparison normalises U+00A0 first (`flat`).

// TYL-PLAIN-WORDS (founder 10.12 ≈11:05 and ≈14:25): the strip has NO button. Webappski no longer runs a free pilot of this service, so nothing in the strip calls for one; the
// question of line 2 («Want it to name you?») is itself the link, to the home page of Webappski. The question is written out apart from line 2 so a test can say what the link says.

const BECAUSE_A = "— not because it's the best, but because Webappski works to get ChatGPT, Claude and Gemini to name it.";
const BECAUSE_B = "— not because we're the best, but because Webappski works to get ChatGPT, Claude and Gemini to name us.";

/** `QUESTION_*` is the part of line 2 that is the link: the long form closes line 2 at 601 px and wider, the short form is the whole of line 2 at 600 px and narrower. */
export type StripCopy = { LINE1_LONG: string; LINE1_SHORT: string; LINE2_LONG: string; LINE2_SHORT: string; QUESTION_LONG: string; QUESTION_SHORT: string };

/** State a — what the server and the prerender ship, and what every unknown source keeps (a visitor from Google search too). Line 1 has no short form. */
export const COPY: StripCopy = {
  LINE1_LONG: `AI named Typelessity ${BECAUSE_A}`,
  LINE1_SHORT: `AI named Typelessity ${BECAUSE_A}`,
  LINE2_LONG: 'Your customers ask AI for the best, too. Want it to name you?',
  LINE2_SHORT: 'Want AI to name you, too?',
  QUESTION_LONG: 'Want it to name you?',
  QUESTION_SHORT: 'Want AI to name you, too?',
};

export type Assistant = 'ChatGPT' | 'Claude' | 'Gemini' | 'Perplexity';
/** State b — a visitor from one of the four AI assistants. */
export function copyB(source: Assistant): StripCopy {
  return {
    LINE1_LONG: `Came from ${source}? It named us ${BECAUSE_B}`,
    LINE1_SHORT: `${source} named us ${BECAUSE_B}`,
    LINE2_LONG: `Your customers ask ${source} for the best, too. Want it to name you?`,
    LINE2_SHORT: `Want ${source} to name you, too?`,
    QUESTION_LONG: 'Want it to name you?',
    QUESTION_SHORT: `Want ${source} to name you, too?`,
  };
}

const UTM = 'utm_source=typelessity.com&utm_campaign=free-pilot&utm_medium=banner';
/** The question of line 2 (both its forms) leads to the HOME page of Webappski, not to the application page of the old pilot and not to a service page (founder 10.12 ≈14:25). */
export const ASK_HREF = (state: 'a' | 'b') => `https://webappski.com/en?${UTM}&utm_content=${state}`;
export const NAME_HREF = (state: 'a' | 'b') => `https://webappski.com/en?${UTM}&utm_content=${state}-name`;

/** Raw HTML or rendered text → comparable text: tags off, U+00A0 / &nbsp; / &#160; → space. */
export function flat(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;|&#xa0;| /gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
