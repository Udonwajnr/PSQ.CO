import { deliveryMethods, deliveryZones } from "@/config/delivery";

const normal = (state) =>
  state
    .toLowerCase()
    .replace(/\bstate\b/g, "")
    .replace(/[^a-z]/g, "");

const inWords = ([shortest, longest]) =>
  shortest === longest
    ? `${longest} working ${longest === 1 ? "day" : "days"}`
    : `${shortest} to ${longest} working days`;

export const findZone = ({ country, state = "" }, zones = deliveryZones) =>
  zones.find(
    (zone) =>
      zone.country === country &&
      (!zone.states || zone.states.some((name) => normal(name) === normal(state))),
  ) ?? null;

/** What can reach this address, cheapest first, for pieces costing `subtotal`. Empty when nothing does. */
export function quoteDelivery(
  destination,
  subtotal,
  { zones = deliveryZones, methods = deliveryMethods } = {},
) {
  const zone = findZone(destination, zones);
  if (!zone) return [];
  return methods
    .filter(({ rates }) => rates[zone.id])
    .map(({ id, name, rates, sample = false }) => {
      const { fee, days, freeFrom = null } = rates[zone.id];
      const free = freeFrom !== null && subtotal >= freeFrom;
      return { id, name, estimate: inWords(days), fee: free ? 0 : fee, freeFrom, sample };
    })
    .toSorted((a, b) => a.fee - b.fee);
}

/** Every price, for the "Shipping information" on a product page. */
export const listRates = () =>
  deliveryMethods.flatMap(({ id, name, rates }) =>
    deliveryZones
      .filter((zone) => rates[zone.id])
      .map((zone) => ({
        key: `${id}-${zone.id}`,
        name,
        zone: zone.name,
        fee: rates[zone.id].fee,
        freeFrom: rates[zone.id].freeFrom ?? null,
        estimate: inWords(rates[zone.id].days),
      })),
  );
