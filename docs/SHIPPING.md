# Shipping and notifications

Code: `src/server/modules/orders/shipment.*`, `src/server/modules/notifications`, `src/server/integrations/shipping`.

## What works, and what is only prepared

| Part                                        | State                                                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Parcels, status by staff, customer tracking | Works                                                                                                      |
| Emails through any SMTP provider            | Works, tested against a local mail server. **No real provider is set up**                                  |
| Courier integration                         | **Prepared only.** No courier is connected. The contract is tested with a made-up courier inside the tests |
| SMS and WhatsApp                            | Not built                                                                                                  |

## Parcels

A parcel holds a whole order. It can be made once the order is paid, its stock is set aside and it is being prepared. If it is cancelled or comes back, another can be made.

```
PENDING ─► READY_FOR_PICKUP ─► PICKED_UP ─► IN_TRANSIT ─► OUT_FOR_DELIVERY ─► DELIVERED
   └───────────┴─► CANCELLED        └────────────┴───────────────┴─► DELIVERY_FAILED ─► (tries again)
                                                                 └─► RETURNED_TO_SENDER
```

- The first status after the store makes the order `SHIPPED` and takes the pieces out of stock. `DELIVERED` delivers the order. A parcel never touches the payment.
- Each piece of news is an unchangeable `shipment_events` row: previous and new status, time, source (staff, courier, system), person and note.
- Courier news with a known `eventKey` is dropped. News that comes late is kept in the history and does not move the parcel back.
- Late, failed and returned parcels are listed under "Late, failed or returned".

**Customers** see a parcel only after it left, with the steps that were recorded and the date the carrier gave, if any. Notes, costs and staff names are never sent to them.

## Delivery prices

`src/config/delivery.js` is the only place with zones, methods, fees, free-delivery limits and delivery times. The server calculates the fee; the browser cannot send one. An order copies the method, time and fee, so later changes do not touch it.

**The values in the file are invented samples**, and checkout says so. The client must decide:

- which states and countries are served, and by which methods
- the fee for each, and from which amount delivery is free
- realistic delivery times
- who pays when a parcel comes back

Then replace the values and remove `sample: true`.

## Connect a courier

1. Get the courier's API documentation and test credentials.
2. Add `src/server/integrations/shipping/<courier>.js`. The contract is at the top of `index.js` there: `id`, `name`, `isReady()`, and `fetchUpdates()`, `readWebhook()` or both.
3. Translate the courier's statuses into ours. Return `null` for those without a meaning; they are logged.
4. Add its credentials to `src/config/env.js` and `.env.example`, and the file to `providers.js`.
5. Test it with the courier's sandbox.

Staff then choose it under "Followed by". Booking and labels are not part of the contract yet.

**Webhook:** `POST /api/webhooks/shipping/<courier>`. `readWebhook()` must check the signature over the raw bytes and throw `WebhookRefused` otherwise. Nothing is read before that. Without a connected courier the address answers 404.

**Polling:** the scheduled job asks every 30 minutes for unfinished parcels, and less and less often when a courier does not answer.

## Notifications

A change and its message are saved in one transaction, in the `notifications` table (an outbox). Sending happens afterwards, so a mail failure can never undo a payment or a delivery.

- **Messages:** order placed, payment confirmed, being prepared, packed, on its way, tracking added, out for delivery, delivered, delivery failed, cancelled. `src/config/notifications.js` switches each one off.
- **No duplicates:** a unique key per event, and each message is claimed before it is sent. If a server dies just after the mail server accepted a message, that one is sent again, with the same Message-ID.
- **Retries:** after 1, 5, 30, 120 and 720 minutes. Then it is marked failed and shown in `/admin/messages`, where staff can try again.
- **Too old:** what could not be sent within 48 hours expires.

### Set up email

| Variable     | Example                                      |
| ------------ | -------------------------------------------- |
| `SMTP_URL`   | `smtps://user:password@smtp.example.com:465` |
| `EMAIL_FROM` | `PSQ.CO <orders@example.com>`                |

Any SMTP provider works; most have a free or low-cost plan, so check its current price and limits. Verify the sending domain there (SPF and DKIM), or messages end up in spam. Without these variables nothing is sent, and the admin says so. In development, messages go to `.dev-mail/`.

## API

| Request                                           | Permission      |
| ------------------------------------------------- | --------------- |
| `GET /api/admin/shipments`                        | `orders.read`   |
| `POST /api/admin/orders/:id/shipments`            | `orders.fulfil` |
| `PUT /api/admin/shipments/:id`, `POST …/:id/move` | `orders.fulfil` |
| `GET /api/admin/notifications`                    | `orders.read`   |
| `POST /api/admin/notifications/:id/retry`         | `orders.update` |

## Limits

One open parcel per order, no partial shipments. Restocking a parcel that came back is done by hand in Inventory. Delivery prices are changed in a file, not in the admin.
