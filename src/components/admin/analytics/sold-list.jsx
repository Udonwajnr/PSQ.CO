import { formatPrice } from "@/lib/catalogue";
import { Thumb } from "@/components/admin/thumb";

/** A short ranking with a bar for each share of the best one. */
export function SoldList({ items }) {
  const most = Math.max(...items.map(({ revenue }) => revenue), 1);
  return (
    <ol className="space-y-3">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 text-sm">
          <Thumb url={item.image} />
          <div className="min-w-0 flex-1">
            <p className="flex justify-between gap-3">
              <span className="truncate font-medium">{item.name}</span>
              <span className="tabular-nums">{formatPrice(item.revenue)}</span>
            </p>
            <span
              aria-hidden="true"
              className="my-1 block h-1 rounded-r-sm bg-chart-current"
              style={{ width: `${(item.revenue / most) * 100}%` }}
            />
            <p className="text-xs text-muted-foreground">
              {item.units} sold in {item.orders} {item.orders === 1 ? "order" : "orders"}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
