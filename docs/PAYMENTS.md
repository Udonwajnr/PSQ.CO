# Payments with Paystack

Code: `src/server/modules/payments` and `src/server/integrations/paystack`.

> **What has been tested.** Every automated and browser test uses a **mocked** Paystack. No payment has been made with real test keys yet, and none with live keys. Do the [test-mode checks](#check-it-in-test-mode) before launch.

## How it works

1. `POST /api/orders/:ref/payment` holds the stock for 30 minutes, records an attempt with a random reference, and asks Paystack for a payment page. Amount, currency and email come from the order.
2. The customer pays on Paystack's own page. Card details never reach this server.
3. The customer returns to `/payment/return`, or a webhook arrives, or the scheduled job looks. All three only mean "go and look".
4. `settle()` asks Paystack's verify endpoint. This is the only code that can mark an order as paid. It needs a success with the same reference, amount, currency, email and mode (test or live).

`settle()` locks the order first and can run any number of times. A database rule allows one applied payment per order.

| Paystack says                                | What happens                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------- |
| `success`                                    | Order `CONFIRMED` and `PAID`, stock firmly set aside                                  |
| `failed`                                     | Attempt `FAILED`, stock released, the customer can try again                          |
| `abandoned`                                  | After 10 minutes, attempt `ABANDONED` and stock released. A late success still counts |
| `ongoing`, `pending`, `processing`, `queued` | Nothing yet; asked again later                                                        |
| `reversed`                                   | Payment `REVERSED`; the order shows the refund                                        |
| No answer                                    | Nothing changes. The hold is kept until Paystack can be asked                         |

A second success, a payment after cancelling and a payment that does not match never pass silently: see [problems for staff](ORDERS.md#problems-for-staff).

## Webhook

`POST /api/webhooks/paystack` checks the signature over the exact bytes before reading anything:

- With `PAYSTACK_WEBHOOK_SECRET`: the `Paystack-Signature` header (HMAC-SHA512 over timestamp and body, 5 minutes of tolerance).
- Without it: the older `X-Paystack-Signature` (HMAC-SHA512 of the body with the secret key).

The event is stored once under a hash of its body, answered at once and handled afterwards. A repeat only raises a counter. Failures are tried again by the [scheduled job](DEPLOYMENT.md#scheduled-job). Handled: `charge.success`, `refund.processed`, `charge.dispute.resolve`. Others are recorded and ignored.

## Set up

1. Create an account at paystack.com and keep the dashboard in **Test Mode**.
2. Settings, API Keys & Webhooks: copy the **test** secret key into `.env.local`. Never into code, chat or Git.
3. Restart the server.

| Variable                  | Needed    | Notes                                                          |
| ------------------------- | --------- | -------------------------------------------------------------- |
| `PAYSTACK_SECRET_KEY`     | Yes       | `sk_test_…`. Without it orders can be placed but not paid      |
| `PAYSTACK_WEBHOOK_SECRET` | Advised   | `whsec_…`, from the same page                                  |
| `PAYSTACK_PUBLIC_KEY`     | No        | Must match the mode of the secret key                          |
| `PAYSTACK_CALLBACK_URL`   | No        | Default `<site>/payment/return`                                |
| `APPLICATION_URL`         | No        | Default `NEXT_PUBLIC_SITE_URL`                                 |
| `PAYSTACK_LIVE`           | Live only | `yes` allows a live key. Otherwise the server refuses to start |

## Webhooks on your own computer

Paystack cannot reach `localhost`. Start an HTTPS tunnel (for example `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`) and enter `https://<tunnel>/api/webhooks/paystack` as the **test** webhook URL. A tunnel makes your computer public, so stop it afterwards.

Without a tunnel, payments are still confirmed when the customer returns, or by `npm run jobs:run`.

## Check it in test mode

Use the test cards and test bank that Paystack's payment page offers in Test Mode.

| Check               | Do                                                     | Expect                                                         |
| ------------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| Success             | Pay with the successful test card                      | "Payment received"; the order is "To prepare" in the admin     |
| Failure             | Use a test card that declines                          | "The payment didn't go through", and a second try works        |
| Abandoned           | Close the payment page                                 | "The payment wasn't finished"; stock is back within 45 minutes |
| Closed after paying | Pay, close the window before returning, run `jobs:run` | The order becomes paid                                         |
| Webhook             | Dashboard, webhook deliveries                          | Status 200                                                     |
| Repeated webhook    | Send it again from the dashboard                       | Nothing changes                                                |
| Refund              | Refund in the dashboard, then "Ask Paystack again"     | The order shows the refund                                     |

## Go live

1. Finish Paystack's business verification.
2. On the live server only: set `sk_live_…`, the live `whsec_…` and `PAYSTACK_LIVE=yes`.
3. Enter the live webhook URL. Test and live have separate settings.
4. Make one small real payment, check it in both dashboards, and refund it.

Test payments are never accepted by a server with live keys, nor the other way round.

## Refunds

Refunds are **manual**: refund the payment in the Paystack dashboard. The order turns to "Refunded" only when Paystack reports the payment as reversed, through its webhook or "Ask Paystack again". Partial refunds are not recognised; note them on the order.

## Reconciliation

Each attempt keeps its reference, amount, channel and the time it was verified, and each webhook its event and result. No card data is stored. A later job can compare these with Paystack's transaction list and settlements; that is not built.
