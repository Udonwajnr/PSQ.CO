import { cn } from "cn";

const TONES = {
  neutral: "bg-secondary text-secondary-foreground before:bg-muted-foreground",
  info: "bg-info/10 text-info before:bg-info",
  good: "bg-success/10 text-success before:bg-success",
  wait: "bg-warning/10 text-warning before:bg-warning",
  bad: "bg-destructive/10 text-destructive before:bg-destructive",
};

/** `state` is an entry of config/admin-labels.js. The word carries the meaning; the colour only helps. */
export function StatusBadge({ state, className }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap before:size-1.5 before:rounded-full",
        TONES[state.tone],
        className,
      )}
    >
      {state.label}
    </span>
  );
}
