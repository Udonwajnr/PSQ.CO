import { describe, expect, it } from "vitest";
import { bucketOf, bucketsOf, changeOf, grainFor, periodOf } from "@/lib/periods";

// Noon in Lagos on 12 March 2026, a Thursday.
const now = new Date("2026-03-12T12:00:00+01:00");
const days = (query) => {
  const { from, to, previous } = periodOf(query, now);
  return [from, to, previous.from, previous.to];
};

describe("periods", () => {
  it("begin and end at midnight in Lagos", () => {
    expect(days({ range: "today" })).toEqual(["2026-03-12", "2026-03-12", "2026-03-11", "2026-03-11"]);
    expect(days({ range: "yesterday" })).toEqual(["2026-03-11", "2026-03-11", "2026-03-10", "2026-03-10"]);
    expect(days({ range: "7d" })).toEqual(["2026-03-06", "2026-03-12", "2026-02-27", "2026-03-05"]);
    expect(days({ range: "last-month" })).toEqual(["2026-02-01", "2026-02-28", "2026-01-01", "2026-01-31"]);
    expect(days({ range: "custom", from: "2026-01-01", to: "2026-01-10" })).toEqual([
      "2026-01-01",
      "2026-01-10",
      "2025-12-22",
      "2025-12-31",
    ]);
    expect(periodOf({ range: "today" }, now).start.toISOString()).toBe("2026-03-11T23:00:00.000Z");
    // 23:30 UTC is already the next day there.
    expect(periodOf({ range: "today" }, new Date("2026-03-12T23:30:00Z")).from).toBe("2026-03-13");
  });

  it("compare a running period with the same stretch of the one before", () => {
    const month = periodOf({ range: "month" }, now);
    expect(month.end).toEqual(now);
    expect(month.previous.end.toISOString()).toBe("2026-02-12T11:00:00.000Z");
    expect(days({ range: "year" })).toEqual(["2026-01-01", "2026-03-12", "2025-01-01", "2025-03-12"]);
    const late = periodOf({ range: "month" }, new Date("2026-03-31T12:00:00+01:00"));
    expect(late.previous.end).toEqual(late.start); // February is shorter, and never runs into March.
  });

  it("choose a step that can be read, and take the one asked for when it fits", () => {
    const grain = (query, asked) => grainFor(periodOf(query, now), asked);
    expect(grain({ range: "today" })).toBe("hour");
    expect(grain({ range: "30d" })).toBe("day");
    expect(grain({ range: "30d" }, "week")).toBe("week");
    expect(grain({ range: "custom", from: "2020-01-01", to: "2026-01-01" }, "day")).toBe("week");
  });

  it("give every step a place, empty ones too", () => {
    expect(bucketsOf(periodOf({ range: "7d" }, now), "day")).toHaveLength(7);
    expect(bucketsOf(periodOf({ range: "today" }, now), "hour")).toHaveLength(12);
    expect(bucketsOf(periodOf({ range: "year" }, now), "month")).toEqual([
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
    ]);
    expect(bucketOf("2026-03-15T23:30:00Z", "week")).toBe("2026-03-16"); // Monday in Lagos
    expect(bucketOf(now, "week")).toBe("2026-03-09");
  });
});

describe("changes", () => {
  it("have a percentage only when there was something before", () => {
    expect(changeOf(150, 100)).toMatchObject({ percent: 50, direction: "up" });
    expect(changeOf(0, 100)).toMatchObject({ percent: -100, direction: "down" });
    expect(changeOf(5, 0)).toMatchObject({ percent: null, direction: "up" });
    expect(changeOf(0, 0)).toMatchObject({ percent: 0, direction: "same" });
    expect(changeOf(50, -100)).toMatchObject({ percent: 150, direction: "up" });
  });
});
