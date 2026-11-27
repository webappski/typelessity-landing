/**
 * The Polish notation of sums in the Polish comparison articles (TYL phase 3, locale judges' best_practice_gap, 26.11): the sign after the number with a NO-BREAK space («149 €», «59 USD»), never the English
 * order («€99», «$59») and never an English thousands comma («$7,997»). In the prose only: what stands between quotation marks is a vendor's own words and is read by no rule here (the quote of meetergo
 * «€79 and €149 a month …» is such a quote), and neither are tags, link targets, URLs, code and the frontmatter. Pure functions of a source, so that a unit spec can read the files and a script can read a copy.
 */

/** The prose of a Polish source as the rules read it: no frontmatter, no code, no tags, no link targets, no URLs, and a `§` where a quotation was. */
export function plProse(source: string): string {
  return source
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .replace(/```[\s\S]*?```|`[^`\n]*`/g, ' ')
    .replace(/<[^>\n]*>/g, ' ')
    .replace(/\]\([^)\n]*\)/g, ']')
    .replace(/https?:\/\/[^\s)<>"]+/g, ' ')
    .replace(/„[^”\n]*”|"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/g, ' § ');
}

/** The rules: each is a name and a pattern that must not match in the prose. */
export const PL_NOTATION_RULES: ReadonlyArray<{ readonly name: string; readonly pattern: RegExp }> = [
  { name: 'a number, an ordinary space and a currency sign (the space must be U+00A0)', pattern: /\d [€$]|\d (?:USD|EUR)\b/ },
  // code-review CR-8 (26.11): the English order with a space or a no-break space between the sign and the number («€ 99»), and the code of the currency before the number («USD 59», «EUR 99»)
  { name: 'the euro sign before the number (English order)', pattern: /€[\u00a0 ]?\d/ },
  { name: 'the dollar sign before the number (English order)', pattern: /\$[\u00a0 ]?\d/ },
  { name: 'the code of the currency before the number (English order)', pattern: /\b(?:USD|EUR)[\u00a0 ]\d/ },
  // The English thousands comma («$7,997», «1,099 €»): a group of one to three digits that does not begin with 0, then comma groups of exactly three. «0,006 USD» is a Polish decimal (a comma, three digits), never a thousands group.
  { name: 'an English thousands comma in a sum', pattern: /(?<![\d,.])[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/ },
  // The English decimal point next to a sign or a code of a currency («49.50 €», «29.99 USD», «0.006 USD»): the Polish decimal is a comma. A date («25.11.2026») has a point after the second group, so it is not read.
  { name: 'an English decimal point in a sum (the Polish decimal is a comma)', pattern: /(?<![\d.])\d+\.\d+[\u00a0 ]?(?:€|\$|USD\b|EUR\b)/ },
  { name: 'a currency sign torn from its decimals ("49 €,50" for "49,50 €")', pattern: /(?:€|USD)[\u00a0 ]?,\d/ },
];

/** `line: rule` for every line of the prose that breaks a rule; empty = the notation holds. */
export function plNotationIssues(source: string): string[] {
  const issues: string[] = [];
  plProse(source).split('\n').forEach((line, i) => {
    for (const r of PL_NOTATION_RULES) if (r.pattern.test(line)) issues.push(`line ${i + 1} of the prose: ${r.name}: «${line.trim().slice(0, 80)}»`);
  });
  return issues;
}
