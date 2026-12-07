import { DECIDED_TIERS } from './price-decision-2026-11-25';

// TY-FSR-PL-PRICE-ZL (founder 2026-12-06, «по 4.5, наверное. Посчитай, сколько это будет в польских злотых, округли, и вот оно и будет сумма»; then «мы не выставляем фактуры в евро для ПОЛЯКОВ потому что мы польская
// фирма — просто напиши для них сумму в польских злотых и ВСЕ»): the hub prints, next to the euro prices, the same three prices in złoty — the euro price × 4,5, rounded to a whole złoty, half up — and nothing else: no rate,
// no date, no «ok.», no word about the currency of the invoice (for a Pole it is the złoty, so «Faktury wystawiamy w euro» would be false). The rate and the sums are the DECISION typed here, not read back from the component:
// a change of the rate or of the rounding in the code is red, and so is a sum that stays old. All three sums stand exactly on a half (670,5 / 1660,5 / 4945,5), so the round-half-up is held by the numbers themselves.
//
// TYL-ZL-ARTICLES (founder 2026-12-07, «Да, злоты на странице для создателей сайтов тоже, и в статьях!»): these rules moved here from e2e/pl-section.spec.ts, word for word, because two specs read them: the hub (1i, on the built
// page) and the Polish articles (e2e/pl-articles-zloty.spec.ts, on the sources); a third, webdev-page Z1, takes ZL_SUM and zlOf (part 3, below). The hub keeps the decision typed here; the articles take the expected sums from the code of the site (src/app/lib/zloty.ts), and one test there holds the two
// together.
// Part 3 (07.12): e2e/webdev-page.spec.ts (Z1) imports ZL_SUM and zlOf from here too and its own copies are gone, so the rate (ZL_RATE) and the rounding (zlOf) are written once in the guards, and every guard
// of a złoty sum reads them from this file. The three sums themselves stand as typed numbers in two places by design, each the check of its own page against the decision: pl-section 1i ([671, 1661, 4946]) and
// webdev-page Z1 (ZL_DECIDED).
export const ZL_RATE = 4.5;
export const zlOf = (euro: number): number => Math.round(euro * ZL_RATE);
/** A sum in złoty: the number (a group separator only above 9 999), a space, «zł» that is not the beginning of a longer word («złożyć», «złotych»); not preceded by a digit, «,» or «.», so the rate «4,50 zł» is not a sum. */
export const ZL_SUM = /(?<![\d,.])(\d+(?: \d{3})*) zł(?!\p{L})/gu;

/** What the złoty line of the hub must say; `[]` = it does. `text` is visible text with every space plain (the whole page or the paragraph of the prices). */
export function zlotyProblems(text: string): string[] {
  const paid = DECIDED_TIERS.filter((t) => t.price > 0);
  const out: string[] = [];
  const found = [...text.matchAll(ZL_SUM)].map((m) => Number(m[1]!.replace(/ /g, '')));
  const want = paid.map((t) => zlOf(t.price));
  if (found.join() !== want.join()) out.push(`the sums in złoty are [${found.join(', ')}], the decided ones are [${want.join(', ')}] (in the order of the tiers, nothing else with «zł»)`);
  for (const t of paid) if (!new RegExp(`(?<![\\w])${t.name} ${zlOf(t.price)} zł netto(?!\\p{L})`, 'u').test(text)) out.push(`${t.name}: «${t.name} ${zlOf(t.price)} zł netto» is not on the hub`);
  return out;
}
/** What the paragraph of the prices must NOT say: the sum is the price, not a conversion («ok.», a rate, a date), and the invoice of a Pole is not in euro (it is in złoty; the page says nothing about it). Read on the paragraph only: a Polish article listed below may say «faktury». */
export function zlotySaysTooMuch(paragraph: string): string[] {
  const out: string[] = [];
  if (/\bok\.\s*\d/.test(paragraph)) out.push('a sum is written as an estimate («ok. N zł»); the founder wants the sum');
  if (/\bkurs/i.test(paragraph)) out.push('the paragraph names a rate («kurs»); the founder wants the sums only');
  if (/faktur/i.test(paragraph)) out.push('the paragraph says something about the invoice («faktur…»); the invoice of a Pole is in złoty and the page does not say it either way');
  if (/\d{1,2}[.\/]\d{1,2}[.\/]20\d\d|\b20\d\d-\d\d-\d\d\b/.test(paragraph)) out.push('the paragraph prints a date next to the sums (no date of a rate: the rate is fixed)');
  return out;
}
