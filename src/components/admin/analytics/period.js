import { siteConfig } from "@/config/site";
import { DEFAULT_RANGE, GRAINS, RANGES } from "@/lib/periods";
import { formatPrice } from "@/lib/catalogue";

const utc = (options) => new Intl.DateTimeFormat(siteConfig.locale, { timeZone: "UTC", ...options });
const dayMonth = utc({ day: "numeric", month: "short" });
const full = utc({ day: "numeric", month: "short", year: "numeric" });
const monthYear = utc({ month: "short", year: "numeric" });
const compact = new Intl.NumberFormat(siteConfig.locale, { notation: "compact", maximumFractionDigits: 1 });

/** "1 Dec to 30 Dec 2026". The days are already days in Lagos, so no time zone is applied. */
export const describeDays = ({ from, to }) =>
  from === to
    ? full.format(new Date(from))
    : `${(from.slice(0, 4) === to.slice(0, 4) ? dayMonth : full).format(new Date(from))} to ${full.format(new Date(to))}`;

export const periodFields = (withGrain) => [
  {
    name: "range",
    label: "Period",
    base: DEFAULT_RANGE,
    type: "select",
    options: RANGES.map(({ id, name }) => ({ value: id, label: name })),
  },
  { name: "from", label: "First day", type: "date", when: { name: "range", is: "custom" } },
  { name: "to", label: "Last day", type: "date", when: { name: "range", is: "custom" } },
  ...(withGrain
    ? [
        {
          name: "grain",
          label: "Step",
          type: "select",
          options: [
            { value: "", label: "Automatic" },
            ...GRAINS.map(({ id, name }) => ({ value: id, label: name })),
          ],
        },
      ]
    : []),
];

/** Only the dates, for links between the analytics pages. */
export const periodQuery = ({ range, from, to }) => {
  const query = new URLSearchParams(Object.entries({ range, from, to }).filter(([, value]) => value));
  return query.size > 0 ? `?${query}` : "";
};

function names(at, grain) {
  const day = new Date(at.slice(0, 10));
  if (grain === "hour")
    return { label: `${full.format(day)}, ${at.slice(11)}:00`, axis: `${at.slice(11)}:00` };
  if (grain === "week") return { label: `Week of ${full.format(day)}`, axis: dayMonth.format(day) };
  if (grain === "month") return { label: monthYear.format(day), axis: monthYear.format(day) };
  if (grain === "year") return { label: at.slice(0, 4), axis: at.slice(0, 4) };
  return { label: full.format(day), axis: dayMonth.format(day) };
}

/** Round steps of 1, 2 or 5, about four of them, always from zero. */
function scaleFor(highest) {
  const rough = Math.max(highest, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].find((factor) => factor * power >= rough) * power);
  const count = Math.max(1, Math.ceil(highest / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

/** `measure` is a field of the series. Money is drawn in naira. */
export function trendOf({ series, previousSeries, grain, period }, measure) {
  const money = measure === "revenue";
  const unit = money ? 100 : 1;
  const scale = scaleFor(Math.max(...[...series, ...previousSeries].map((point) => point[measure])) / unit);
  const top = scale.at(-1) * unit;
  const text = (point) => (point ? (money ? formatPrice(point[measure]) : String(point[measure])) : null);
  const part = (point) => (point ? point[measure] / top : null);
  const points = Array.from({ length: Math.max(series.length, previousSeries.length) }, (_, index) => {
    const now = series[index];
    const before = previousSeries[index];
    return {
      ...(now ? names(now.at, grain) : { label: "Not in this period", axis: "" }),
      value: part(now),
      valueText: text(now),
      before: part(before),
      beforeText: text(before),
      beforeLabel: before ? names(before.at, grain).label : null,
    };
  });
  return {
    points,
    ticks: scale.map((value) => ({
      at: value / scale.at(-1),
      text: `${money ? "₦" : ""}${compact.format(value)}`,
    })),
    currentName: describeDays(period),
    previousName: describeDays(period.previous),
  };
}
