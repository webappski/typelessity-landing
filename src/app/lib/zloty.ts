// The złoty sums of the three paid tiers, printed by the Polish hub /pl and by the Polish page for web developers /pl/dla-tworcow-stron (TY-FSR-PL-PRICE-ZL, Z1).
// One rate and one calculation for both pages, so the two lines cannot say two different things.

/** The złoty the Polish way (CLDR `pl`: the number, a no-break space, «zł»; no group separator under 10 000): «671 zł». */
const PLN_PL = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', minimumFractionDigits: 0, maximumFractionDigits: 0 });

/**
 * Founder 2026-12-06 («по 4.5, наверное. Посчитай, сколько это будет в польских злотых, округли, и вот оно и будет сумма»; «мы не выставляем фактуры в евро для ПОЛЯКОВ … просто напиши для них сумму в польских злотых»):
 * the złoty sum of a tier = the euro price × 4,5, rounded. The page prints the sums only: no rate, no date, no «ok.», nothing about the invoice. Changed only by the founder's word.
 */
export const PLN_PER_EUR = 4.5;

/** A euro price as the cards print it («€149», «€1,099») in whole złoty at the fixed rate, rounded half up (`Math.round`): 149 → 671, 369 → 1661, 1099 → 4946 (each exactly on a half). */
export const zloty = (price: string): string => PLN_PL.format(Math.round(Number(price.replace(/\D/g, '')) * PLN_PER_EUR));

/** The slots of the Polish key `hub.pricing.pln`, from the four tier cards of the home page (Free Pilot first): the three paid tiers. */
export const zlotySlots = (tiers: ReadonlyArray<{ readonly price: string }>): { starter: string; pro: string; enterprise: string } => ({
  starter: zloty(tiers[1].price),
  pro: zloty(tiers[2].price),
  enterprise: zloty(tiers[3].price),
});
