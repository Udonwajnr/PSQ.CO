import "server-only";
import { siteConfig } from "@/config/site";
import { formatPrice } from "@/lib/catalogue";
import { formatDate, formatDateTime } from "@/lib/dates";
import { compose } from "@/server/integrations/email";
import { privateOrderUrl } from "@/server/security/order-key";

/*
 * What each message says. The text is made when it is sent, from the order as it is then. No street,
 * phone number or payment detail goes in an email: the link opens the order.
 */

const totals = (order) => [
  ...order.items.map((item) => [
    `${item.name}${item.variantName ? `, ${item.variantName}` : ""} × ${item.quantity}`,
    formatPrice(item.lineTotal),
  ]),
  [order.deliveryName, formatPrice(order.shippingFee)],
  ["Total", formatPrice(order.total)],
];

const parcel = (shipment) =>
  shipment
    ? [
        ["Carrier", shipment.carrier],
        ["Tracking number", shipment.trackingNumber],
        ["Expected", shipment.estimatedDelivery && `${formatDate(shipment.estimatedDelivery)} (estimate)`],
      ].filter(([, value]) => value)
    : [];

const TEMPLATES = {
  ORDER_PLACED: (order) => ({
    subject: `We have your order ${order.number}`,
    title: "Your order is saved",
    paragraphs: [
      `It is not paid yet. Pay by ${formatDateTime(order.payBefore)}, and we start on it. After that it is cancelled and nothing is charged.`,
    ],
    rows: totals(order),
    action: "Pay or see your order",
  }),
  PAYMENT_CONFIRMED: (order) => ({
    subject: `Payment received for ${order.number}`,
    title: "Thank you, your payment arrived",
    paragraphs: ["Your order is confirmed. We write again when it is packed and on its way."],
    rows: totals(order),
  }),
  ORDER_PROCESSING: () => ({
    subject: (number) => `We’re preparing ${number}`,
    title: "We’re preparing your order",
    paragraphs: ["Your pieces are being checked and packed. There is nothing you need to do."],
  }),
  ORDER_READY: () => ({
    subject: (number) => `${number} is packed`,
    title: "Your order is packed",
    paragraphs: ["It is ready for the courier. We write again when it leaves."],
  }),
  ORDER_CANCELLED: (order) => ({
    subject: `${order.number} was cancelled`,
    title: "Your order was cancelled",
    paragraphs: [
      order.refundStatus === "REFUNDED"
        ? "Paystack has confirmed that your payment was returned. Your bank can take a few days to show it."
        : order.refundStatus === "REQUIRED"
          ? "You paid for this order, so the store owes you a refund. It is handled by a person and has not been sent yet."
          : "Nothing was charged.",
    ],
  }),
  SHIPPED: (order, shipment) => ({
    subject: `${order.number} is on its way`,
    title: "Your order is on its way",
    paragraphs: [
      shipment.trackingUrl || shipment.trackingNumber
        ? "Follow the parcel with the details below."
        : "There is no tracking number for this parcel. We write again when it moves.",
    ],
    rows: parcel(shipment),
    link: shipment.trackingUrl,
  }),
  TRACKING_ADDED: (order, shipment) => ({
    subject: `Tracking details for ${order.number}`,
    title: "You can now follow your parcel",
    paragraphs: ["The courier gave us a tracking number."],
    rows: parcel(shipment),
    link: shipment.trackingUrl,
  }),
  OUT_FOR_DELIVERY: (order, shipment) => ({
    subject: `${order.number} is out for delivery`,
    title: "Your parcel is out for delivery",
    paragraphs: ["Keep your phone close: the courier may call you."],
    rows: parcel(shipment),
    link: shipment.trackingUrl,
  }),
  DELIVERED: (order) => ({
    subject: `${order.number} was delivered`,
    title: "Your parcel was delivered",
    paragraphs: ["If it isn’t with you, or something is wrong, open the order and tell us."],
  }),
  DELIVERY_FAILED: (order, shipment) => ({
    subject: `We couldn’t deliver ${order.number}`,
    title: "The courier couldn’t deliver your parcel",
    paragraphs: ["Your order is safe. We’re arranging what happens next and will write again."],
    rows: parcel(shipment),
    link: shipment.trackingUrl,
  }),
};

/** `order` comes with its items, and its money as ordinary numbers. */
export function renderNotification({ id, kind, order, shipment }) {
  const { subject, title, paragraphs, rows, action, link } = TEMPLATES[kind](order, shipment);
  return compose({
    kind: `order-${kind.toLowerCase()}`,
    // The same for every try, so a mail server can recognise a repeat.
    messageId: `<${id}@${new URL(siteConfig.url).hostname}>`,
    to: order.email,
    subject: typeof subject === "function" ? subject(order.number) : subject,
    title,
    paragraphs: [`Hello ${order.firstName},`, ...paragraphs, `Order ${order.number}`],
    rows,
    action: { label: action ?? "See your order", url: privateOrderUrl(order.id) },
    link: link ? { label: "Track the parcel with the courier", url: link } : null,
  });
}
