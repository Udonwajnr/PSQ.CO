# Dashboard and analytics

Code: `src/server/modules/analytics`, `src/lib/periods.js`, `src/components/admin/analytics`.

## What the figures mean

| Figure              | Definition                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| Revenue             | Totals of orders whose payment Paystack confirmed in the period, with delivery, before refunds |
| Refunds             | Totals of orders whose refund was confirmed in the period, whenever they were paid             |
| Net revenue         | Revenue minus refunds                                                                          |
| Average order value | Revenue divided by paid orders                                                                 |
| Products sold       | Pieces in those paid orders                                                                    |
| Total orders        | Orders placed in the period, paid or not                                                       |
| Pending             | Of those, not sent and not cancelled                                                           |
| Completed           | Orders delivered in the period                                                                 |
| Total customers     | Customer accounts at the end of the period                                                     |
| Stock value         | Pieces on hand times cost price. Pieces without one are left out, and counted beside it        |

Unpaid, failed and abandoned payments are never revenue. Amounts come from the copies in the order, never from today's prices. In customer analytics a person is an email address, because guests can buy.

## Periods

Days run from midnight to midnight in **Lagos**. A period that is still running is compared with the same stretch of the one before. Growth from zero shows "New, was 0" instead of a percentage. The chart's step (day, week, month, year) can be chosen; one day is shown by the hour, and a step that would give more than 370 points is replaced by a longer one.

## Access

Sales figures need `analytics.read`. Names and emails of the best customers also need `customers.read`. Every page, route and service checks; the menu only hides what cannot be opened.

`GET /api/admin/analytics/{sales,products,customers}`, `GET /api/admin/customers`.

## Speed

- Figures are read live and not cached, so they are never out of date. Revisit when a report takes over a second.
- Database aggregates do the work; no list of orders is loaded into the server.
- Indexes: `orders(paidAt)`, `(createdAt, id)`, `(status, createdAt, id)`, `(email, paidAt)`, and partial ones on `refundedAt` and `deliveredAt`.
- The overview streams: each panel appears when it is ready.
- The chart is hand-drawn SVG, so there is no chart library to download.

## Limits

No export, no visitor or conversion figures, no profit report, no saved reports. Partial refunds are not seen (see [Payments](PAYMENTS.md#refunds)).
