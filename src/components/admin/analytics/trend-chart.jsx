"use client";

import { useState } from "react";

/**
 * One measure over time against the period before. Drawn by hand: two lines need no chart library.
 * All text arrives formatted from the server, so browser and server never disagree.
 *
 * `points`: { label, axis, value, before, beforeLabel, valueText, beforeText }. `ticks`: { at, text },
 * with `at` between 0 and 1. `value` and `before` are between 0 and 1 too, or null.
 */
export function TrendChart({ name, points, ticks, currentName, previousName }) {
  const [pointed, setActive] = useState(null);
  const last = points.length - 1;
  // Another period can have fewer points than the one that was pointed at.
  const active = pointed === null || pointed > last ? null : pointed;
  const x = (index) => (last === 0 ? 50 : (index / last) * 100);
  const y = (value) => (1 - value) * 100;
  const path = (key) =>
    points
      .flatMap((point, index) =>
        point[key] === null ? [] : `${x(index).toFixed(2)},${y(point[key]).toFixed(2)}`,
      )
      .map((pair, index) => `${index === 0 ? "M" : "L"}${pair}`)
      .join("");
  const line = path("value");
  const end = points.findLastIndex(({ value }) => value !== null);
  const shown = active === null ? null : points[active];
  const marked = shown && shown.value !== null ? active : end;
  // About six dates fit, fewer on a phone.
  const every = Math.max(1, Math.ceil(points.length / 6));

  function follow(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (event.clientX - box.left) / box.width;
    setActive(Math.min(last, Math.max(0, Math.round(part * last))));
  }
  function onKeyDown(event) {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    const target =
      event.key === "Home" ? 0 : event.key === "End" ? last : step ? (active ?? end) + step : null;
    if (target === null) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, target)));
  }
  const say = (point) =>
    `${point.label}: ${point.valueText ?? "still to come"}. ${previousName}: ${point.beforeText ?? "nothing to compare"}`;

  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Key color="bg-chart-current">{currentName}</Key>
        <Key color="bg-chart-previous">{previousName}</Key>
      </figcaption>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div
          aria-hidden="true"
          className="relative w-12 text-right text-xs text-muted-foreground tabular-nums"
        >
          {ticks.map(({ at, text }) => (
            <span key={at} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(at)}%` }}>
              {text}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${name}, point by point`}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={active ?? end}
          aria-valuetext={say(points[active ?? end])}
          onKeyDown={onKeyDown}
          onFocus={(event) => event.currentTarget.matches(":focus-visible") && setActive(active ?? end)}
          onBlur={() => setActive(null)}
          onPointerMove={follow}
          onPointerDown={follow}
          onPointerLeave={() => setActive(null)}
          className="relative h-56 touch-pan-y rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-64"
        >
          {ticks.map(({ at }) => (
            <span
              key={at}
              className={`absolute inset-x-0 border-t ${at === 0 ? "border-muted-foreground/50" : "border-border"}`}
              style={{ top: `${y(at)}%` }}
            />
          ))}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
          >
            {end > 0 ? (
              <path d={`${line}L${x(end).toFixed(2)},100L0,100Z`} className="fill-chart-current/10" />
            ) : null}
            <path
              d={path("before")}
              fill="none"
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-chart-previous"
            />
            <path
              d={line}
              fill="none"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-chart-current"
            />
          </svg>
          {shown ? (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-foreground/40"
              style={{ left: `${x(active)}%` }}
            />
          ) : null}
          {shown?.before != null ? (
            <Dot x={x(active)} y={y(shown.before)} className="bg-chart-previous" />
          ) : null}
          {marked >= 0 ? (
            <Dot x={x(marked)} y={y(points[marked].value)} className="bg-chart-current" />
          ) : null}
          {shown ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 z-10 w-max max-w-56 rounded-md border bg-popover px-3 py-2 text-xs shadow-md"
              style={
                x(active) > 50
                  ? { right: `calc(${100 - x(active)}% + 10px)` }
                  : { left: `calc(${x(active)}% + 10px)` }
              }
            >
              <Row color="bg-chart-current" value={shown.valueText ?? "Still to come"} label={shown.label} />
              {shown.beforeText ? (
                <Row color="bg-chart-previous" value={shown.beforeText} label={shown.beforeLabel} />
              ) : null}
            </div>
          ) : null}
        </div>
        <div aria-hidden="true" className="relative col-start-2 mt-2 h-4 text-xs text-muted-foreground">
          {points.map((point, index) =>
            index % every === 0 && (index === 0 || last - index >= every / 2 || index === last) ? (
              <span
                key={index}
                className={`absolute whitespace-nowrap ${index === 0 && last > 0 ? "" : index === last && last > 0 ? "-translate-x-full" : "-translate-x-1/2"} ${(index / every) % 2 === 1 ? "max-sm:hidden" : ""}`}
                style={{ left: `${x(index)}%` }}
              >
                {point.axis}
              </span>
            ) : null,
          )}
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">
          Show as a table
        </summary>
        <div className="mt-2 max-h-72 overflow-auto rounded-md border">
          <table className="w-full text-left tabular-nums [&_td]:px-3 [&_td]:py-1.5 [&_th]:px-3 [&_th]:py-2">
            <thead className="sticky top-0 bg-secondary">
              <tr>
                <th scope="col">When</th>
                <th scope="col" className="text-right">
                  {name}
                </th>
                <th scope="col" className="text-right">
                  Before
                </th>
              </tr>
            </thead>
            <tbody>
              {points.map((point, index) => (
                <tr key={index} className="border-t">
                  <td>{point.label}</td>
                  <td className="text-right">{point.valueText ?? ""}</td>
                  <td className="text-right">{point.beforeText ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

const Key = ({ color, children }) => (
  <span className="flex items-center gap-2">
    <span aria-hidden="true" className={`h-0.5 w-4 ${color}`} />
    {children}
  </span>
);
const Dot = ({ x, y, className }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-card ${className}`}
    style={{ left: `${x}%`, top: `${y}%` }}
  />
);
const Row = ({ color, value, label }) => (
  <div className="flex items-center gap-2 py-0.5">
    <span className={`h-0.5 w-3 shrink-0 ${color}`} />
    <span className="font-semibold tabular-nums">{value}</span>
    <span className="text-muted-foreground">{label}</span>
  </div>
);
