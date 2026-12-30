import { MinusIcon, PlusIcon } from "lucide-react";
import { cn } from "cn";
import { MAX_QUANTITY } from "@/lib/cart";

export function QuantityStepper({ label, value, onChange, max = MAX_QUANTITY, className, bordered = false }) {
  const step = cn("grid h-11 place-items-center disabled:opacity-30", bordered ? "flex-1" : "w-11");

  return (
    <div
      role="group"
      aria-label={`Quantity of ${label}`}
      className={cn(
        "flex items-center",
        bordered && "divide-x divide-foreground border border-foreground",
        className,
      )}
    >
      <button
        type="button"
        aria-label="One fewer"
        className={step}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <MinusIcon aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </button>
      <span
        aria-live="polite"
        className={cn("grid h-11 place-items-center tabular-nums", bordered ? "flex-1" : "w-5")}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="One more"
        className={step}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <PlusIcon aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
