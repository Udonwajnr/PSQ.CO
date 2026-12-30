import { addDays, dayOf, startOfDay } from "@/lib/dates";

/*
 * What "last 7 days" means, in one place. Days begin at midnight in Lagos (UTC+1 all year).
 *
 * A period that is still running ends now, and is compared with the same stretch of the one before:
 * this month until the 12th at noon against last month until the 12th at noon. Anything else would
 * make every running month look like a bad one.
 */
export const RANGES = [
  { id: "today", name: "Today" },
  { id: "yesterday", name: "Yesterday" },
  { id: "7d", name: "Last 7 days" },
  { id: "30d", name: "Last 30 days" },
  { id: "month", name: "This month" },
  { id: "last-month", name: "Last month" },
  { id: "year", name: "This year" },
  { id: "custom", name: "Custom" },
];
export const DEFAULT_RANGE = "30d";
export const GRAINS = [
  { id: "day", name: "Daily" },
  { id: "week", name: "Weekly" },
  { id: "month", name: "Monthly" },
  { id: "year", name: "Yearly" },
];
/** More points than this cannot be told apart on a screen. */
const MAX_POINTS = 370;

const firstOfMonth = (day) => `${day.slice(0, 7)}-01`;
const monthBefore = (day) => firstOfMonth(addDays(firstOfMonth(day), -1));
const monthAfter = (day) => firstOfMonth(addDays(firstOfMonth(day), 32));
const daysBetween = (from, to) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / (24 * 60 * 60 * 1000));

/** First day, the day after the last, and the first day of the period to compare with. */
function daysOf(range, today, custom) {
  const tomorrow = addDays(today, 1);
  switch (range) {
    case "today":
      return [today, tomorrow, addDays(today, -1)];
    case "yesterday":
      return [addDays(today, -1), today, addDays(today, -2)];
    case "7d":
      return [addDays(today, -6), tomorrow, addDays(today, -13)];
    case "month":
      return [firstOfMonth(today), monthAfter(today), monthBefore(today)];
    case "last-month":
      return [monthBefore(today), firstOfMonth(today), monthBefore(monthBefore(today))];
    case "year": {
      const year = Number(today.slice(0, 4));
      return [`${year}-01-01`, `${year + 1}-01-01`, `${year - 1}-01-01`];
    }
    case "custom": {
      const end = addDays(custom.to, 1);
      return [custom.from, end, addDays(custom.from, -daysBetween(custom.from, end))];
    }
    default:
      return [addDays(today, -29), tomorrow, addDays(today, -59)];
  }
}

/** `{ start, end }` are moments, `end` not included. `from` and `to` are the days they fall on. */
export function periodOf({ range = DEFAULT_RANGE, from, to } = {}, now = new Date()) {
  const [first, after, before] = daysOf(range, dayOf(now), { from, to });
  const start = startOfDay(first);
  const end = new Date(Math.min(startOfDay(after).getTime(), Math.max(now.getTime(), start.getTime())));
  const previousStart = startOfDay(before);
  const running = end < startOfDay(after);
  // A whole month against a whole month, though one is longer. Never into the period itself.
  const previousEnd = running
    ? new Date(Math.min(previousStart.getTime() + (end - start), start.getTime()))
    : start;
  const describe = (a, b) => ({ start: a, end: b, from: dayOf(a), to: dayOf(b.getTime() - 1) });
  return {
    range,
    days: daysBetween(first, after),
    ...describe(start, end),
    previous: describe(previousStart, previousEnd),
  };
}

const LENGTH = { hour: 1 / 24, day: 1, week: 7, month: 28, year: 365 };

/** The step between two points: what was asked for, unless that makes one point or far too many. */
export function grainFor(period, asked) {
  if (period.days <= 1) return "hour";
  const fits = (grain) => period.days / LENGTH[grain] <= MAX_POINTS;
  if (asked && fits(asked)) return asked;
  const fitting = period.days <= 45 ? "day" : period.days <= 200 ? "week" : "month";
  return asked ? GRAINS.map(({ id }) => id).find(fits) : fitting;
}

const HOUR = 60 * 60 * 1000;
/** The start of the step that a moment falls in, as "2026-12-30" or "2026-12-30 14", in Lagos. */
export function bucketOf(moment, grain) {
  const local = new Date(new Date(moment).getTime() + HOUR).toISOString();
  const day = local.slice(0, 10);
  if (grain === "hour") return `${day} ${local.slice(11, 13)}`;
  if (grain === "week") return addDays(day, -((new Date(day).getUTCDay() + 6) % 7)); // Monday
  if (grain === "month") return firstOfMonth(day);
  if (grain === "year") return `${day.slice(0, 4)}-01-01`;
  return day;
}

/** Every step of a period, empty ones too, so a quiet day is a zero and not a gap. */
export function bucketsOf({ start, end }, grain) {
  const buckets = [];
  let at = start.getTime();
  while (at < end.getTime()) {
    const bucket = bucketOf(at, grain);
    if (buckets.at(-1) !== bucket) buckets.push(bucket);
    at += grain === "hour" ? HOUR : 24 * HOUR;
  }
  return buckets;
}

/**
 * The change against the period before. `percent` is null when there was nothing before: growing from
 * zero has no percentage.
 */
export function changeOf(value, before) {
  const direction = value > before ? "up" : value < before ? "down" : "same";
  const percent =
    before === 0 ? (value === 0 ? 0 : null) : Math.round(((value - before) / Math.abs(before)) * 1000) / 10;
  return { value, before, direction, percent };
}
