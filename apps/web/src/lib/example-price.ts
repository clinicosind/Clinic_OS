/** An example, not an offer. The owner sets the real price here, then changes the words in PriceBuilder. Rupees a month, before tax. */
export const EXAMPLE_PRICE = { firstDoctor: 1999, eachExtraDoctor: 999, monthsPaidInAYear: 10 };

export function examplePrice(doctors: number) {
  const month = EXAMPLE_PRICE.firstDoctor + Math.max(0, doctors - 1) * EXAMPLE_PRICE.eachExtraDoctor;
  return { month, year: month * EXAMPLE_PRICE.monthsPaidInAYear };
}
