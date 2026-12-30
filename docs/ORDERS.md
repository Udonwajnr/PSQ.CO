# Cart, checkout and orders

Code: `src/server/modules/{cart,orders}`. See also [Payments](PAYMENTS.md), [Inventory](INVENTORY.md) and [Shipping](SHIPPING.md).

## Cart

Carts are in the database. A visitor's browser holds a random secret in an `HttpOnly` cookie, and the database only its hash. After signing in, the visitor's cart joins the account's cart. A line is a variant and a quantity (10 at most), never a price: each read looks up today's price and stock, corrects the lines and says what changed. A cart sets no stock aside.

## Checkout

1. The browser asks `POST /api/checkout/quote` for pieces, delivery methods and totals. The server works all of them out.
2. The answer carries `agreement`, a fingerprint of what the customer saw.
3. `POST /api/checkout` sends contact, address, method, `agreement` and a `checkoutKey`. It has no field for a price, a total or a customer ID; sending one is refused.
4. The server calculates everything again. If the fingerprint differs, because a price or the stock changed, it answers 409 and the customer reviews the new summary.
5. The order is written with copies of names, SKUs, prices, address, delivery method and fee. Later changes to the catalogue or the delivery settings never reach it.

One `checkoutKey` makes one order, however often the button is pressed.

## Who can open an order

| Person         | How                                                                                 |
| -------------- | ----------------------------------------------------------------------------------- |
| Customer       | `/account/orders`. Only orders with their own account ID; any other is a 404        |
| Guest          | `/order/<key>`, a random 256-bit key of which only the hash is stored               |
| Guest, no link | `/order/find` emails the link when number and email match. The answer never says so |
| Staff          | `/admin/orders`, with `orders.read`                                                 |

The order number (`PSQ-7K3M9XQD`) gives no access. The private link shows town and state, with email and phone masked. Whoever has it can also cancel an unpaid order, ask to cancel a paid one and ask for a return.

## Lifecycle

```
PENDING_PAYMENT ─► CONFIRMED ─► PROCESSING ─► READY_FOR_SHIPMENT ─► SHIPPED ─► DELIVERED
       └──────────────┴─────────────┴─────────────────┴─► CANCELLED
```

- `CONFIRMED` is set only by a verified payment.
- `PROCESSING` and later need the money **and** the stock.
- `SHIPPED` and `DELIVERED` follow the parcel; nobody sets them by hand.
- Anything else answers 409. Every step is written to the order's history in the same transaction.

Payment, stock and refund have their own fields, so none can stand in for another:

| Field           | Values                                                       |
| --------------- | ------------------------------------------------------------ |
| `paymentStatus` | `UNPAID`, `PENDING`, `PAID`, `REVERSED`                      |
| `stockStatus`   | `NONE`, `HELD`, `RESERVED`, `SHORT`, `RELEASED`, `FULFILLED` |
| `refundStatus`  | `NONE`, `REQUIRED`, `REFUNDED`                               |

`order.state.js` is the only code that changes them.

## Cancelling

A customer cancels an unpaid order at once. After payment they ask, and staff agree or decline. Staff with `orders.cancel` can cancel until the parcel leaves. Cancelling releases the stock and, if money was paid, marks the order as needing a refund. **It sends no money.** See [refunds](PAYMENTS.md#refunds).

## Returns

Within 14 days of delivery a customer asks to return pieces. Staff accept or refuse, then record the piece's condition when it arrives. Only a piece that can be sold again goes back into stock.

**Foundation only:** return labels, exchanges, refund amounts per piece and emails about returns do not exist. Refunds are made by hand.

## Problems for staff

A problem is recorded on the order and listed under "Needs attention" until someone says what they did.

| Type                | Meaning                                                  |
| ------------------- | -------------------------------------------------------- |
| `STOCK_SHORT`       | Paid after the hold ended, and the pieces were gone      |
| `PAID_AFTER_CANCEL` | The payment arrived after the order was cancelled        |
| `PAID_TWICE`        | A second payment succeeded                               |
| `PAYMENT_MISMATCH`  | Reference, amount, currency, email or mode did not match |
| `PAYMENT_REVERSED`  | Paystack says the money went back                        |
| `DELIVERY_FAILED`   | The carrier could not deliver                            |
| `PARCEL_RETURNED`   | The parcel came back                                     |

## API

| Request                                                                     | Who                              |
| --------------------------------------------------------------------------- | -------------------------------- |
| `GET, DELETE /api/cart`, `POST /api/cart/items`, `PATCH, DELETE …/:id`      | The cart's owner                 |
| `POST /api/checkout/quote`, `POST /api/checkout`                            | The cart's owner                 |
| `GET /api/orders`                                                           | Signed in                        |
| `GET /api/orders/:ref`, `POST …/cancel`, `…/returns`                        | Owner, by number or key          |
| `POST /api/orders/find`                                                     | Anyone. Limited                  |
| `GET /api/admin/orders`, `…/:id`                                            | `orders.read`                    |
| `POST /api/admin/orders/:id/move`, `…/stock`                                | `orders.fulfil`                  |
| `POST …/:id/cancel`, `DELETE …/:id/cancel-request`, `POST …/exceptions/:id` | `orders.cancel`                  |
| `POST …/:id/notes`                                                          | `orders.update`                  |
| `GET /api/admin/returns`, `POST …/:id`                                      | `returns.read`, `returns.manage` |

## To confirm with the client

`src/config/order-policy.js` holds assumptions: 48 hours to pay, 30 minutes of held stock, 14 days to return.
