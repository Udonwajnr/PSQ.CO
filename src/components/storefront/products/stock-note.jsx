import { cn } from "cn";
import { stockStatus } from "@/lib/catalogue";

const dots = {
  "in-stock": "bg-success",
  low: "bg-warning",
  "sold-out": "border border-current",
};

/** "In stock", "Only 3 left" or "Sold out", from the real quantity. */
export function StockNote({ available, className, children }) {
  const status = stockStatus(available);
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap lowercase", className)}>
      <span
        aria-hidden="true"
        className={cn("size-2 shrink-0 rounded-full ring-1 ring-background/70", dots[status.id])}
      />
      <span>
        {status.label}
        {children}
      </span>
    </span>
  );
}
