// TY-PRICE-CUT: the monthly prices as the founder decided them on 2026-11-25 (≈11:30: «цены мы увеличиваем … оставить бесплатным free pilot»;
// ≈14:00, the final numbers: «давай цены 0, 149, 369 и 1099»). The rule behind the first, computed numbers (151/364/1093) was the nearest competitor ÷ 1.5,
// never below our cost; the nearest is anny — webappski-ops resources/typelessity/competitors/price-from-anny-2026-11-25.md. The final numbers are the founder's.
//
// This file is the DECISION, typed once, on purpose: the specs that read the site's own code (home.content.ts) agree with the site even when
// the site still carries an old price, so they cannot go red on a surface somebody forgot. This one can. The product's own list
// (typelessity packages/api/src/lib/developer-tiers.ts TIER_DISPLAY) is read by e2e/pricing-faq-facts.spec.ts — that is the seam guard
// between the two repositories; here is the guard between the decision and every surface of this one.
//
// `shown` is how a visitor reads the price on a card or in a sentence («€1,099»: founder 2026-11-25 ≈14:05, «FROM 1099 не нужно - просто 1099» — no «from» before
// the Enterprise price; what is agreed per contract is the volume above the 6,000 requests, not the price); `price` is the number a machine reads
// (JSON-LD `price`, no thousands separator).

export interface DecidedTier {
  readonly name: string;
  readonly price: number;
  readonly shown: string;
}

export const DECIDED_AT = '2026-11-25';

export const DECIDED_TIERS: readonly DecidedTier[] = [
  { name: 'Free Pilot', price: 0, shown: '€0' },
  { name: 'Starter', price: 149, shown: '€149' },
  { name: 'Pro', price: 369, shown: '€369' },
  { name: 'Enterprise', price: 1099, shown: '€1,099' },
];

/**
 * The prices this decision retired: Starter €39, Pro €149, Enterprise €399 before 2026-11-25. They may stand only as dated history («Updated 2026-… — what changed»).
 * €149 is also the NEW Starter price, so the bare amount 149 proves nothing: the bare list holds the two amounts no tier uses now, and the
 * pairs hold the old list as «name + amount» («Pro €149» is retired, «Starter €149» is decided).
 */
export const RETIRED_PRICES: readonly number[] = [39, 399];
export const RETIRED_PAIRS: ReadonlyArray<readonly [name: string, amount: number]> = [['Starter', 39], ['Pro', 149], ['Enterprise', 399]];

/**
 * B2 (founder 2026-11-26, variant A, «без пометки, как на webappski»): the English surfaces that print our prices carry no tax label — no «VAT», «net», «netto»,
 * «gross», «excl. tax», no «НДС». The Polish pages of the landing say «netto»: the hub (e2e/pl-section.spec.ts, 1h: after the three paid prices, the word only) and the Polish articles
 * (src/app/lib/price-labels.spec.ts: the same class on every price of ours, and the English articles with no label).
 * The bare price is true: the seller is not an EU VAT payer, and the Terms (§4.3) say the prices exclude VAT unless stated otherwise.
 * Used by src/app/discovery/llms-pricing.spec.ts (the sources and the llms files) and e2e/price-decision.spec.ts (the built pages and their JSON-LD).
 */
export const TAX_LABEL_EN = /\b(?:VAT|netto|brutto)\b|\bprices?\s+(?:are\s+|is\s+)?(?:net|gross|exclusive|inclusive)\b|\b(?:net|gross)\s+prices?\b|\bexcl(?:uding|usive)\s+(?:of\s+)?tax(?:es)?\b|НДС/i;
