# Inventory

Code: `src/server/modules/inventory`.

## Three figures

| Figure    | Meaning                                           |
| --------- | ------------------------------------------------- |
| On hand   | Pieces physically in the store                    |
| Reserved  | Of those, set aside for orders                    |
| Available | On hand minus reserved. The only figure sold from |

Available is calculated, never stored. The database itself refuses negative stock and more reserved than on hand.

## Ledger

`ledger.js` is the only code that changes a figure. Each change adds an `inventory_movements` row with the type, quantity, both figures before and after, the order, the person and the reason. The database refuses edits and deletions of those rows.

| Type                                            | On hand | Reserved |
| ----------------------------------------------- | ------- | -------- |
| Opening stock, received, counted more, returned | +       |          |
| Counted less, damaged, lost                     | −       |          |
| Set aside for an order                          |         | +        |
| Released                                        |         | −        |
| Sent                                            | −       | −        |

## An order's stock

1. **Placed.** Nothing is set aside.
2. **Payment opened.** All pieces are held for 30 minutes, or none are and the customer is told.
3. **Paid.** The hold becomes firm. If it had already ended, the pieces are set aside now. If they are gone, the order is still paid and becomes `STOCK_SHORT` for staff: the payment is never dropped.
4. **Failed, or hold ended.** Released, but only after Paystack said that no money is on its way.
5. **Cancelled.** Released.
6. **Parcel left.** On hand and reserved both go down.
7. **Returned and resellable.** On hand goes up.

## Two buyers, one piece

PostgreSQL row locks decide. A transaction locks the order, then its stock rows in a fixed order, then checks and changes. The second buyer waits, sees the new figure and is told it is sold out. `tests/integration` runs real simultaneous requests against PostgreSQL to prove this, not unit tests.

## Permissions

`inventory.read`, `inventory.receive`, `inventory.update` (low level), `inventory.adjust` (managers and above), `inventory.history.read`. The stock value also needs `analytics.read`.

## API

`GET /api/admin/inventory`, `GET, PATCH …/:id`, `POST …/:id/receive`, `POST …/:id/adjust`, `GET …/movements`.

## Limits

One location. No suppliers, purchase orders, batches or barcode scanning.
