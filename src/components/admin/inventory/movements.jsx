import Link from "next/link";
import { movementType } from "@/config/admin-labels";
import { formatDateTime } from "@/lib/dates";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const change = (before, after) => (before === after ? String(after) : `${before} → ${after}`);

export function Movements({ items, showItem = false, mayOpenOrders }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4">When</TableHead>
          {showItem ? <TableHead>Piece</TableHead> : null}
          <TableHead>What happened</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="text-right">In the store</TableHead>
          <TableHead className="text-right">Set aside</TableHead>
          <TableHead className="pr-4">Why, and who</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((move) => (
          <TableRow key={move.id}>
            <TableCell className="pl-4 text-muted-foreground">{formatDateTime(move.createdAt)}</TableCell>
            {showItem ? (
              <TableCell>
                <Link
                  href={`/admin/inventory/${move.itemId}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {move.sku}
                </Link>
                <span className="block text-xs text-muted-foreground">{move.name ?? "No longer sold"}</span>
              </TableCell>
            ) : null}
            <TableCell>{movementType[move.type].label}</TableCell>
            <TableCell className="text-right tabular-nums">
              {movementType[move.type].sign}
              {move.quantity}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {change(move.onHandBefore, move.onHandAfter)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {change(move.reservedBefore, move.reservedAfter)}
            </TableCell>
            <TableCell className="min-w-52 pr-4 whitespace-normal">
              {move.reason}
              {move.order ? (
                <>
                  {move.reason ? " " : ""}
                  {mayOpenOrders ? (
                    <Link href={`/admin/orders/${move.order.id}`} className="underline underline-offset-4">
                      {move.order.number}
                    </Link>
                  ) : (
                    move.order.number
                  )}
                </>
              ) : null}
              <span className="block text-xs text-muted-foreground">{move.actorName}</span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
