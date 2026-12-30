import { describe, expect, it } from "vitest";
import { providerCanMove } from "@/config/shipment-status";
import { findZone, listRates, quoteDelivery } from "@/lib/delivery-rates";

const zones = [
  { id: "city", name: "City", country: "NG", states: ["Lagos"] },
  { id: "rest", name: "Rest", country: "NG" },
];
const methods = [
  {
    id: "slow",
    name: "Slow",
    rates: { city: { fee: 100, days: [3, 5], freeFrom: 5000 }, rest: { fee: 300, days: [7, 7] } },
  },
  { id: "fast", name: "Fast", rates: { city: { fee: 900, days: [1, 1] } } },
];
const quote = (state, subtotal = 0, country = "NG") =>
  quoteDelivery({ country, state }, subtotal, { zones, methods }).map(({ id, fee }) => [id, fee]);

describe("delivery rates", () => {
  it("finds the zone, however the state is written", () => {
    for (const state of ["Lagos", "lagos state", " LAGOS "]) {
      expect(findZone({ country: "NG", state }, zones).id).toBe("city");
    }
    expect(findZone({ country: "NG", state: "Kano" }, zones).id).toBe("rest");
    expect(findZone({ country: "GH", state: "Lagos" }, zones)).toBeNull();
  });

  it("prices each method by zone, cheapest first, and leaves out what does not reach it", () => {
    expect(quote("Lagos")).toEqual([
      ["slow", 100],
      ["fast", 900],
    ]);
    expect(quote("Kano")).toEqual([["slow", 300]]);
    expect(quote("Accra", 0, "GH")).toEqual([]);
  });

  it("is free from the threshold on, only where there is one", () => {
    expect(quote("Lagos", 4999)[0]).toEqual(["slow", 100]);
    expect(quote("Lagos", 5000)[0]).toEqual(["slow", 0]);
    expect(quote("Kano", 9999)).toEqual([["slow", 300]]);
  });

  it("describes times as working days", () => {
    const [slow, fast] = quoteDelivery({ country: "NG", state: "Lagos" }, 0, { zones, methods });
    expect([slow.estimate, fast.estimate]).toEqual(["3 to 5 working days", "1 working day"]);
  });

  it("marks every rate that ships with the code as a sample", () => {
    expect(quoteDelivery({ country: "NG", state: "Lagos" }, 0).every(({ sample }) => sample)).toBe(true);
    expect(listRates()).toHaveLength(3);
  });
});

describe("news from a courier", () => {
  it("can skip steps but never goes back", () => {
    expect(providerCanMove("PENDING", "OUT_FOR_DELIVERY")).toBe(true);
    expect(providerCanMove("OUT_FOR_DELIVERY", "IN_TRANSIT")).toBe(false);
    expect(providerCanMove("DELIVERY_FAILED", "IN_TRANSIT")).toBe(true);
    for (const done of ["DELIVERED", "RETURNED_TO_SENDER", "CANCELLED"]) {
      expect(providerCanMove(done, "IN_TRANSIT")).toBe(false);
    }
  });
});
