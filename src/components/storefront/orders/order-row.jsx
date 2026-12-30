import Link from "next/link";
import { orderStatus } from "@/config/order-labels";
import { formatPrice } from "@/lib/catalogue";
import { formatDate } from "@/lib/dates";
import { ProductImage } from "@/components/storefront/products/product-image";

export function OrderRow({ order }) {
  return (
    <li className="border-b">
      <Link
        href={`/account/orders/${order.number}`}
        className="group flex flex-wrap items-center gap-x-6 gap-y-3 py-4"
      >
        <span className="flex gap-1">
          {(order.images.length > 0 ? order.images : [null]).map((url, index) => (
            <span key={index} className="relative block h-20 w-16 bg-muted">
              <ProductImage image={url && { url }} alt="" sizes="64px" />
            </span>
          ))}
        </span>
        <span className="min-w-40 flex-1">
          <span className="block font-semibold underline-offset-4 group-hover:underline">{order.number}</span>
          <span className="block text-sm text-muted-foreground">
            {formatDate(order.placedAt)}, {order.itemCount} {order.itemCount === 1 ? "piece" : "pieces"}
          </span>
        </span>
        <span className="text-right">
          <span className="block">{formatPrice(order.total)}</span>
          <span className="block text-sm text-muted-foreground">{orderStatus[order.status]}</span>
        </span>
      </Link>
    </li>
  );
}
