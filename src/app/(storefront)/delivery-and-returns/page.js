import Link from "next/link";
import { deliveryMethods } from "@/config/delivery";
import { RETURN_WITHIN_DAYS } from "@/config/order-policy";
import { formatPrice } from "@/lib/catalogue";
import { listRates } from "@/lib/delivery-rates";
import { InfoPage } from "@/components/storefront/info-page";

export const metadata = {
  title: "Delivery and returns",
  description: "What delivery costs, how long it takes, and how to send something back.",
  alternates: { canonical: "/delivery-and-returns" },
};

export default function DeliveryPage() {
  return (
    <InfoPage
      title="Delivery and returns"
      intro="You see the full price, delivery included, before you place an order."
    >
      <h2 id="prices">Prices and times</h2>
      {/* From config/delivery.js, the same figures checkout uses. */}
      <table>
        <thead>
          <tr>
            <th scope="col">Delivery</th>
            <th scope="col">Price</th>
            <th scope="col">Usually takes</th>
          </tr>
        </thead>
        <tbody>
          {listRates().map(({ key, name, zone, fee, freeFrom, estimate }) => (
            <tr key={key}>
              <th scope="row" className="font-normal">
                {name}, {zone}
              </th>
              <td>
                {formatPrice(fee)}
                {freeFrom === null ? "" : `, free from ${formatPrice(freeFrom)}`}
              </td>
              <td>{estimate}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {deliveryMethods.some(({ sample }) => sample) ? (
        <p>These are samples. The store’s real delivery terms haven’t been set yet.</p>
      ) : null}
      <p>
        Times are estimates, counted in working days from the day your parcel leaves us. We deliver within
        Nigeria. Checkout shows the options for your address.
      </p>
      <h2 id="follow">Following your parcel</h2>
      <p>
        Your order page shows each step, and the tracking number once there is one. If you ordered without an
        account and lost the link, <Link href="/order/find">have it sent to you again</Link>.
      </p>
      <h2 id="cancel">Cancelling</h2>
      <p>
        You can cancel an order yourself until it is paid. After that, ask us from the order page. We can
        cancel it as long as the parcel hasn’t left.
      </p>
      <h2 id="returns">Sending something back</h2>
      <ol>
        <li>
          Open your order page within {RETURN_WITHIN_DAYS} days of delivery and choose the pieces you want to
          return.
        </li>
        <li>Wait for our answer. It appears on the same page, and tells you what to do next.</li>
        <li>Send the piece back unworn, in the packaging it came in.</li>
        <li>We check it when it arrives, and refund the way you paid.</li>
      </ol>
      <h2 id="damaged">Damaged or wrong</h2>
      <p>
        <Link href="/contact">Write to us</Link> with your order number and what is wrong. Keep the packaging
        until we have answered.
      </p>
    </InfoPage>
  );
}
