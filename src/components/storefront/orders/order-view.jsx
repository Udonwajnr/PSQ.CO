import { orderJourney, orderStatus, parcelStatus, returnStatus } from "@/config/order-labels";
import { RETURN_WITHIN_DAYS } from "@/config/order-policy";
import { countryName } from "@/lib/countries";
import { formatDate, formatDateTime } from "@/lib/dates";
import { AddressLines } from "@/components/storefront/account/address-lines";
import { AccountSection } from "@/components/storefront/account/section";
import { OrderLine, OrderTotals } from "@/components/storefront/orders/order-line";
import { CancelOrder, KeepLink, ReturnItem } from "@/components/storefront/orders/order-requests";
import { PaymentPanel } from "@/components/storefront/orders/payment-panel";

/** One order, for its owner. `orderRef` is its number in an account, or its private key. */
export function OrderView({ order, orderRef, ready, returned = false, guest = false }) {
  const { address } = order;
  const cancelled = order.status === "CANCELLED";
  const canReturn = order.items.some(({ returnable }) => returnable > 0);

  return (
    <>
      <header className="mb-8 md:mb-10">
        <h1 className="animate-focus-in type-title">Order {order.number}</h1>
        <p className="mt-3 text-muted-foreground">
          {orderStatus[order.status]}. Placed on {formatDate(order.placedAt)}.
        </p>
      </header>

      {cancelled ? (
        <Cancelled order={order} />
      ) : (
        <PaymentPanel
          orderRef={orderRef}
          ready={ready}
          returned={returned}
          order={{
            paid: order.paymentStatus === "PAID",
            started: order.paymentStatus === "PENDING",
            reversed: order.paymentStatus === "REVERSED",
            canPay: order.canPay,
            total: order.total,
            payBefore: formatDateTime(order.payBefore),
            paidOn: order.paidAt ? formatDate(order.paidAt) : null,
          }}
        />
      )}
      {order.paymentStatus === "REVERSED" && !cancelled ? <Returned /> : null}

      {guest ? (
        <div className="my-6">
          <p className="max-w-prose">
            Keep this page’s link. It’s how you follow the order. Anyone who has it can follow and cancel the
            order too, but can’t see your street, email or phone number.
          </p>
          <KeepLink />
        </div>
      ) : null}

      <div className="mt-8 space-y-2">
        {order.paidAt && !cancelled ? <Journey order={order} /> : null}
        {order.parcels.map((parcel, index) => (
          <Parcel
            key={parcel.id}
            parcel={parcel}
            title={order.parcels.length > 1 ? `Parcel ${index + 1}` : "Parcel"}
          />
        ))}

        <AccountSection title="Pieces">
          <ul className="border-t">
            {order.items.map((item) => (
              <OrderLine
                key={item.id}
                image={item.image && { url: item.image }}
                name={item.name}
                variantName={item.variantName}
                quantity={item.quantity}
                total={item.lineTotal}
              >
                {item.returns.map((request) => (
                  <p key={request.id} className="text-sm">
                    Return of {request.quantity}: {returnStatus[request.status].toLowerCase()}
                  </p>
                ))}
                {item.returnable > 0 ? <ReturnItem orderRef={orderRef} item={item} /> : null}
              </OrderLine>
            ))}
          </ul>
          <OrderTotals
            subtotal={order.subtotal}
            deliveryName={order.delivery.name}
            fee={order.shippingFee}
            total={order.total}
          />
          {canReturn ? (
            <p className="text-sm text-muted-foreground">
              You can ask to return a piece within {RETURN_WITHIN_DAYS} days of delivery.
            </p>
          ) : null}
        </AccountSection>

        <div className="grid gap-x-6 sm:grid-cols-2">
          <AccountSection title="Delivery">
            <AddressLines address={{ ...address, country: countryName(address.country) }} />
            <p className="mt-3 text-muted-foreground">
              {order.delivery.name}. {order.delivery.estimate}.
            </p>
          </AccountSection>
          <AccountSection title="Contact">
            <p>
              {order.contact.firstName} {order.contact.lastName}
            </p>
            <p className="break-all">{order.contact.email}</p>
            <p>{order.contact.phone}</p>
          </AccountSection>
        </div>

        {order.canCancel || order.canAskToCancel || (order.cancelRequestedAt && !cancelled) ? (
          <AccountSection title="Changed your mind?">
            {order.cancelRequestedAt ? (
              <p>
                You asked to cancel on {formatDate(order.cancelRequestedAt)}. The store hasn’t answered yet.
              </p>
            ) : (
              <CancelOrder orderRef={orderRef} free={order.canCancel} />
            )}
          </AccountSection>
        ) : null}
      </div>
    </>
  );
}

/** Only what was recorded: a step that nobody reported is not listed. */
function Parcel({ parcel, title }) {
  return (
    <AccountSection title={title}>
      <p className="mb-4 text-lg font-semibold">{parcelStatus[parcel.status].name}</p>
      {parcelStatus[parcel.status].next ? (
        <p className="mb-4 max-w-prose">{parcelStatus[parcel.status].next}</p>
      ) : null}
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        <ol aria-label="Tracking history">
          {parcel.history.map(({ status, at }, index) => (
            <li key={index} className="relative flex gap-4 pb-5 last:pb-0">
              {index < parcel.history.length - 1 ? (
                <span aria-hidden="true" className="absolute top-4 bottom-0 left-[0.28rem] w-px bg-border" />
              ) : null}
              <span
                aria-hidden="true"
                className={`relative mt-1.5 size-2.5 shrink-0 border border-foreground ${index === parcel.history.length - 1 ? "bg-foreground" : "bg-background"}`}
              />
              <span>
                <span className="block">{parcelStatus[status].name}</span>
                <span className="block text-sm text-muted-foreground">{formatDateTime(at)}</span>
              </span>
            </li>
          ))}
        </ol>
        <div>
          <dl className="grid content-start gap-x-6 gap-y-2 sm:grid-cols-[10rem_1fr]">
            <Fact name="Carrier">{parcel.carrier}</Fact>
            <Fact name="Tracking number">{parcel.trackingNumber}</Fact>
            <Fact name="Expected">
              {!parcel.deliveredAt && parcel.estimatedDelivery && formatDate(parcel.estimatedDelivery)}
            </Fact>
          </dl>
          {parcel.trackingUrl ? (
            <a
              href={parcel.trackingUrl}
              rel="noreferrer nofollow"
              target="_blank"
              className="mt-2 inline-flex min-h-11 items-center lowercase underline underline-offset-4"
            >
              Track with the carrier<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
        </div>
      </div>
    </AccountSection>
  );
}

function Fact({ name, children }) {
  return children ? (
    <>
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="break-words">{children}</dd>
    </>
  ) : null;
}

function Cancelled({ order }) {
  return (
    <section className="border border-foreground p-5 sm:p-7">
      <h2 className="mb-3 text-2xl font-semibold tracking-tight">This order was cancelled</h2>
      <p className="max-w-prose">
        {order.refundStatus === "REFUNDED"
          ? "Paystack has confirmed that your payment was returned. Your bank can take a few days to show it."
          : order.refundStatus === "REQUIRED"
            ? "You paid for it, so the store owes you a refund. It isn’t sent automatically; contact the store if you hear nothing."
            : "Nothing was charged."}
      </p>
    </section>
  );
}

const Returned = () => (
  <section className="border border-foreground p-5 sm:p-7">
    <h2 className="mb-3 text-2xl font-semibold tracking-tight">Your payment was returned</h2>
    <p>Paystack has confirmed that the money went back. Your bank can take a few days to show it.</p>
  </section>
);

/** The steps that were taken carry their date. */
function Journey({ order }) {
  const reached = new Map(order.history.map(({ status, at }) => [status, at]));
  const position = orderJourney.indexOf(order.status);
  return (
    <AccountSection title="Progress">
      <ol className="grid gap-y-4 sm:grid-cols-5">
        {orderJourney.map((status, index) => {
          const done = index <= position;
          return (
            <li
              key={status}
              aria-current={index === position ? "step" : undefined}
              className={`flex gap-3 sm:block sm:border-t-2 sm:pt-3 ${done ? "sm:border-foreground" : "text-muted-foreground"}`}
            >
              <span
                aria-hidden="true"
                className={`mt-1.5 size-2.5 shrink-0 border border-foreground sm:hidden ${done ? "bg-foreground" : ""}`}
              />
              <span>
                <span className={`block ${index === position ? "font-semibold" : ""}`}>
                  {orderStatus[status]}
                  {done ? null : <span className="sr-only"> (not yet)</span>}
                </span>
                {done && reached.has(status) ? (
                  <span className="block text-sm text-muted-foreground">
                    {formatDate(reached.get(status))}
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
    </AccountSection>
  );
}
