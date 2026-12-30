import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import { cn } from "cn";

const ICON = { up: ArrowUpRightIcon, down: ArrowDownRightIcon, same: ArrowRightIcon };
const WORD = { up: "Up", down: "Down", same: "No change" };

/** A row of figures that belong together, split by hairlines. */
export const Figures = ({ children, className }) => (
  <dl
    className={cn(
      "grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-card sm:grid-cols-3 lg:grid-cols-4 [&>*]:shadow-[0_0_0_1px_var(--border)]",
      className,
    )}
  >
    {children}
  </dl>
);

/**
 * `change` comes from the analytics service. Green and red only where more is clearly better
 * (`judge`); a longer queue of orders is neither good nor bad.
 */
export function Figure({ label, value, change, judge = true, note }) {
  const Icon = change && ICON[change.direction];
  return (
    <div className="flex min-w-0 flex-col gap-1 p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tracking-tight [overflow-wrap:anywhere] md:text-2xl">{value}</dd>
      {change ? (
        <dd
          className={cn(
            "flex items-center gap-1 text-sm",
            !judge || change.direction === "same"
              ? "text-muted-foreground"
              : change.direction === "up"
                ? "text-success"
                : "text-destructive",
          )}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          <span className="sr-only">{WORD[change.direction]} </span>
          {change.percent === null ? "New, was 0" : `${Math.abs(change.percent)}%`}
        </dd>
      ) : null}
      {note ? <dd className="text-xs text-muted-foreground">{note}</dd> : null}
    </div>
  );
}
