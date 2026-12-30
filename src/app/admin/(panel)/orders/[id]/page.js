import Link from "next/link";
import { notFound } from "next/navigation";
import {
  attemptStatus,
  exceptionType,
  movementType,
  orderStatus,
  paymentStatus,
  refundStatus,
  returnStatus,
  stockStatus,
} from "@/config/admin-labels";
import { formatPrice } from "@/lib/catalogue";
import { countryName } from "@/lib/countries";
import { formatDateTime } from "@/lib/dates";
import { requireStaffPage } from "@/server/auth/session";
import { getOrder, listCarriers } from "@/server/modules/orders";
import { ActionButton, ActionDialog } from "@/components/admin/action-dialog";
import { Message } from "@/components/admin/messages";
import { Parcel, parcelFields } from "@/components/admin/orders/parcel";
import { PageHeader } from "@/components/admin/page-header";
import { ReturnActions } from "@/components/admin/return-actions";
import { Facts, Panel } from "@/components/admin/section";
import { StatusBadge } from "@/components/admin/status-badge";
import { Thumb } from "@/components/admin/thumb";
import { AddressLines } from "@/components/storefront/account/address-lines";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Order" };

const STEP = {
  PROCESSING: { label: "Start preparing", done: "The order is being prepared." },
  READY_FOR_SHIPMENT: { label: "Mark as packed", done: "The order is ready to send." },
};
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

export default async function OrderPage({ params }) {
  const { id } = await params;
  const { actor } = await requireStaffPage(`/admin/orders/${id}`, "orders.read");
  if (!UUID.test(id)) notFound();
  const [order, choices] = await Promise.all([
    getOrder(actor, id).catch((error) => {
      if (error.status === 404) notFound();
      throw error;
    }),
    listCarriers(actor),
  ]);
  const may = (permission) => actor.permissions.includes(permission);
  const path = `/api/admin/orders/${id}`;
  const open = order.exceptions.filter(({ resolvedAt }) => !resolvedAt);
  const step = order.next.find((status) => STEP[status]);
  const workable = order.paymentStatus === "PAID" && order.stockStatus === "RESERVED";
  const canMakeParcel =
    order.paymentStatus === "PAID" &&
    (order.status === "SHIPPED" ||
      (["PROCESSING", "READY_FOR_SHIPMENT"].includes(order.status) && workable)) &&
    order.shipments.every(({ status }) => ["CANCELLED", "RETURNED_TO_SENDER"].includes(status));

  return (
    <>
      <PageHeader
        trail={[{ label: "Orders", href: "/admin/orders" }]}
        title={order.number}
        description={`Placed ${formatDateTime(order.placedAt)}`}
        badges={
          <>
            <StatusBadge state={orderStatus[order.status]} />
            <StatusBadge state={paymentStatus[order.paymentStatus]} />
          </>
        }
        actions={
          <>
            {may("orders.cancel") && order.next.includes("CANCELLED") ? (
              <ActionDialog
                label="Cancel order"
                title={`Cancel ${order.number}?`}
                description={
                  order.paymentStatus === "PAID"
                    ? "Its pieces go back on sale. The money is NOT sent back by this: refund it in the Paystack dashboard. This can’t be undone."
                    : "Its pieces go back on sale. This can’t be undone."
                }
                path={`${path}/cancel`}
                fields={[{ name: "reason", label: "Reason, for staff", required: "Say why.", max: 500 }]}
                confirm="Cancel this order"
                done="Order cancelled."
                danger
              />
            ) : null}
            {may("orders.fulfil") && step && workable ? (
              <ActionButton path={`${path}/move`} body={{ to: step }} done={STEP[step].done}>
                {STEP[step].label}
              </ActionButton>
            ) : null}
          </>
        }
      />

      <Attention
        {...{ order, open, path }}
        mayDecide={may("orders.cancel")}
        mayFulfil={may("orders.fulfil")}
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-6">
          <Panel
            title="Pieces"
            flush
            actions={<StatusBadge state={stockStatus[order.stockStatus]} />}
            className="overflow-hidden"
          >
            <ul className="border-t">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 border-b px-4 py-3 text-sm">
                  <Thumb url={item.image} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{[item.name, item.variantName].filter(Boolean).join(", ")}</p>
                    <p className="text-muted-foreground">
                      {item.sku}, {item.quantity} × {formatPrice(item.unitPrice)}
                    </p>
                  </div>
                  <span className="tabular-nums">{formatPrice(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-y-1.5 p-4 text-sm [&_dd]:text-right [&_dd]:tabular-nums">
              <dt className="text-muted-foreground">Pieces</dt>
              <dd>{formatPrice(order.subtotal)}</dd>
              <dt className="text-muted-foreground">{order.delivery.name}</dt>
              <dd>{order.shippingFee === 0 ? "Free" : formatPrice(order.shippingFee)}</dd>
              <dt className="font-semibold">Total</dt>
              <dd className="font-semibold">{formatPrice(order.total)}</dd>
            </dl>
          </Panel>

          <Panel
            title="Parcel"
            flush
            description={
              order.shipments.length > 0
                ? null
                : canMakeParcel
                  ? "Make the parcel once you know who carries it."
                  : "A parcel can be made once the order is paid and being prepared."
            }
            actions={
              may("orders.fulfil") && canMakeParcel ? (
                <ActionDialog
                  label={order.shipments.length > 0 ? "Send again" : "Make parcel"}
                  title="New parcel"
                  description="It holds everything in this order. Nothing is booked with a courier: arrange that yourself."
                  path={`${path}/shipments`}
                  variant="default"
                  fields={parcelFields(choices)}
                  confirm="Make parcel"
                  done="Parcel made."
                />
              ) : null
            }
          >
            {order.shipments.length > 0 ? (
              <div className="border-t">
                {order.shipments.toReversed().map((parcel) => (
                  <Parcel
                    key={parcel.id}
                    parcel={parcel}
                    choices={choices}
                    mayFulfil={may("orders.fulfil")}
                  />
                ))}
              </div>
            ) : null}
          </Panel>

          <Panel
            title="Payments"
            flush
            description={
              order.payments.length === 0
                ? order.status === "PENDING_PAYMENT"
                  ? `The customer hasn’t started paying. They can until ${formatDateTime(order.payBefore)}.`
                  : "No payment was started."
                : null
            }
            actions={
              may("orders.update") && order.payments.length > 0 ? (
                <ActionButton path={`${path}/payments/check`} variant="outline" done="Asked Paystack again.">
                  Ask Paystack again
                </ActionButton>
              ) : null
            }
          >
            {order.payments.length > 0 ? (
              <Table className="border-t">
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Reference</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Started</TableHead>
                    <TableHead className="pr-4">Confirmed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="max-w-56 min-w-40 pl-4 [overflow-wrap:anywhere] whitespace-normal">
                        {payment.reference}
                        {payment.failureReason ? (
                          <span className="block max-w-64 whitespace-normal text-muted-foreground">
                            {payment.failureReason}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <StatusBadge state={attemptStatus[payment.status]} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatPrice(payment.amount)}</TableCell>
                      <TableCell>{formatDateTime(payment.startedAt)}</TableCell>
                      <TableCell className="pr-4">
                        {payment.verifiedAt ? formatDateTime(payment.verifiedAt) : "No"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : null}
          </Panel>

          {order.returns.length > 0 ? (
            <Panel title="Returns" flush>
              <ul className="border-t">
                {order.returns.map((request) => (
                  <li
                    key={request.id}
                    className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3 text-sm last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        {request.quantity} × {request.name}
                        <StatusBadge state={returnStatus[request.status]} />
                      </p>
                      <p>{request.reason}</p>
                      {request.staffNote ? (
                        <p className="text-muted-foreground">{request.staffNote}</p>
                      ) : null}
                    </div>
                    {may("returns.manage") ? <ReturnActions request={request} /> : null}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel title="History">
            <ol className="space-y-4 text-sm">
              {order.events.toReversed().map((event) => (
                <li key={event.id} className="border-l-2 pl-3">
                  {event.kind === "STATUS" ? (
                    <span className="block font-medium">{orderStatus[event.to].label}</span>
                  ) : null}
                  {event.note ? <span className="block [overflow-wrap:anywhere]">{event.note}</span> : null}
                  <span className="block text-xs text-muted-foreground">
                    {formatDateTime(event.at)}, {event.actorName}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="grid min-w-0 gap-6">
          <Panel title="Customer">
            <div className="space-y-3 text-sm [overflow-wrap:anywhere]">
              <p>
                <span className="block font-medium">
                  {order.contact.firstName} {order.contact.lastName}
                </span>
                <a
                  className="block underline-offset-4 hover:underline"
                  href={`mailto:${order.contact.email}`}
                >
                  {order.contact.email}
                </a>
                <a className="block underline-offset-4 hover:underline" href={`tel:${order.contact.phone}`}>
                  {order.contact.phone}
                </a>
                <span className="block text-muted-foreground">
                  {order.hasAccount ? "Has an account" : "Ordered without an account"}
                </span>
              </p>
              <div>
                <h3 className="mb-1 text-xs text-muted-foreground">Deliver to</h3>
                <AddressLines address={{ ...order.address, country: countryName(order.address.country) }} />
              </div>
              <Facts
                items={[
                  ["Method", order.delivery.name],
                  ["Promised", order.delivery.estimate],
                  ["Paid", order.paidAt && formatDateTime(order.paidAt)],
                  ["Refund", order.refundStatus !== "NONE" && refundStatus[order.refundStatus].label],
                  ["Cancelled", order.cancelReason],
                ]}
              />
            </div>
          </Panel>

          <Panel
            title="Staff notes"
            description="Customers never see these."
            actions={
              may("orders.update") ? (
                <ActionDialog
                  label="Add note"
                  path={`${path}/notes`}
                  fields={[
                    {
                      name: "body",
                      label: "Note",
                      type: "lines",
                      required: "Write a note first.",
                      max: 2000,
                    },
                  ]}
                  confirm="Save note"
                  done="Note saved."
                />
              ) : null
            }
          >
            {order.notes.length > 0 ? (
              <ul className="space-y-4 text-sm">
                {order.notes.toReversed().map((note) => (
                  <li key={note.id}>
                    <p className="[overflow-wrap:anywhere] whitespace-pre-line">{note.body}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(note.at)}, {note.authorName}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No notes yet.</p>
            )}
          </Panel>

          <Panel title="Emails to the customer" flush>
            {order.notifications.length > 0 ? (
              <ul className="border-t">
                {order.notifications.toReversed().map((message) => (
                  <Message key={message.id} message={message} mayRetry={may("orders.update")} />
                ))}
              </ul>
            ) : (
              <p className="px-4 pb-4 text-sm text-muted-foreground">None yet.</p>
            )}
          </Panel>

          {order.movements.length > 0 ? (
            <Panel title="Stock">
              <ul className="space-y-2 text-sm">
                {order.movements.map((move) => (
                  <li key={move.id}>
                    {movementType[move.type].label}: {move.quantity} of {move.sku}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(move.at)}, {move.actorName}
                    </span>
                  </li>
                ))}
              </ul>
              {may("inventory.history.read") ? (
                <Link
                  href="/admin/inventory/history"
                  className="mt-3 inline-block text-sm underline underline-offset-4"
                >
                  All stock changes
                </Link>
              ) : null}
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** What a person has to decide, above everything else. */
function Attention({ order, open, path, mayDecide, mayFulfil }) {
  const asked = order.cancelRequest && order.status !== "CANCELLED";
  const sorted = order.exceptions.filter(({ resolvedAt }) => resolvedAt);
  if (open.length === 0 && !asked && order.refundStatus !== "REQUIRED" && sorted.length === 0) return null;
  return (
    <section aria-label="Needs attention" className="grid gap-3">
      {open.map((item) => (
        <Warning
          key={item.id}
          title={exceptionType[item.type]}
          actions={
            <>
              {item.type === "STOCK_SHORT" && mayFulfil ? (
                <ActionButton path={`${path}/stock`} done="The stock is set aside.">
                  Set stock aside now
                </ActionButton>
              ) : null}
              {mayDecide ? (
                <ActionDialog
                  label="Mark as sorted"
                  title="What did you do about it?"
                  description="This closes the warning. It moves no money and no stock."
                  path={`${path}/exceptions/${item.id}`}
                  fields={[
                    { name: "resolution", label: "What was done", required: "Say what was done.", max: 500 },
                  ]}
                  done="Marked as sorted."
                />
              ) : null}
            </>
          }
        >
          {[item.detail, formatDateTime(item.createdAt)].filter(Boolean).join(". ")}
        </Warning>
      ))}
      {asked ? (
        <Warning
          title="The customer wants to cancel"
          actions={
            mayDecide ? (
              <ActionDialog
                label="Keep the order"
                title="Turn the request down?"
                description="The customer isn’t emailed about this, so contact them yourself."
                path={`${path}/cancel-request`}
                method="DELETE"
                fields={[{ name: "reason", label: "Reason, for staff", required: "Say why.", max: 500 }]}
                done="The order goes on."
              />
            ) : null
          }
        >
          {order.cancelRequest.reason || "No reason given"}. {formatDateTime(order.cancelRequest.at)}. To
          agree, use Cancel order.
        </Warning>
      ) : null}
      {order.refundStatus === "REQUIRED" ? (
        <Warning title="This customer is owed a refund">
          Nothing was sent yet. Refund the payment in the Paystack dashboard. It shows here once Paystack
          confirms it.
        </Warning>
      ) : null}
      {sorted.length > 0 ? (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            Problems sorted earlier ({sorted.length})
          </summary>
          <ul className="mt-2 space-y-2">
            {sorted.map((item) => (
              <li key={item.id}>
                {exceptionType[item.type]}. {item.resolution}{" "}
                <span className="text-muted-foreground">
                  ({item.resolvedByName}, {formatDateTime(item.resolvedAt)})
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function Warning({ title, children, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
      <div className="min-w-0">
        <h2 className="font-semibold">{title}</h2>
        <p className="[overflow-wrap:anywhere]">{children}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
