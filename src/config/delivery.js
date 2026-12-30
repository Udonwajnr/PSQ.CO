/**
 * Where the store delivers, how, and what it costs in kobo. This file is the only place with delivery
 * prices; the server reads it and the browser only ever shows the result.
 *
 * SAMPLES: these areas, names, times and fees are invented so that checkout can be built and tested.
 * The client must replace them before the store opens. `sample: true` shows a note at checkout.
 * Orders copy the name, time and fee, so changing them here never changes an order.
 */

/** The first zone that fits an address is used. Leave out `states` for the rest of the country. */
export const deliveryZones = [
  { id: "lagos", name: "Lagos", country: "NG", states: ["Lagos"] },
  { id: "nigeria", name: "Rest of Nigeria", country: "NG" },
];

/**
 * `rates` has a price per zone; a method does not reach a zone that is not listed.
 *   fee       in kobo. 0 is free.
 *   days      working days, shortest and longest. An estimate, never a promise.
 *   freeFrom  optional: free when the pieces cost at least this much, in kobo.
 */
export const deliveryMethods = [
  {
    id: "lagos",
    name: "Lagos delivery",
    sample: true,
    rates: { lagos: { fee: 350_000, days: [1, 2] } },
  },
  {
    id: "nationwide",
    name: "Nationwide delivery",
    sample: true,
    rates: { lagos: { fee: 600_000, days: [3, 5] }, nigeria: { fee: 600_000, days: [3, 5] } },
  },
];

/** Countries that at least one method reaches. */
export const deliveryCountries = [
  ...new Set(
    deliveryZones
      .filter(({ id }) => deliveryMethods.some(({ rates }) => rates[id]))
      .map(({ country }) => country),
  ),
];
