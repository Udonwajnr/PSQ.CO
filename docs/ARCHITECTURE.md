# Architecture

One Next.js application, deployed as one unit and divided internally into modules with enforced boundaries (a modular monolith). There is no separate API server.

## Request flow

```
Browser
  ├─ page ───────────► src/app/**/page.js ──┐
  └─ HTTP request ──► src/app/api/**/route.js ─┤
                                               ▼
                          src/server/modules/<module>/index.js
                             service ► Prisma ► PostgreSQL
                                │
                                └► src/server/integrations/<provider>, such as email or Paystack
```

- **Route Handlers** translate HTTP: validate input, call one service, return its result. No business rules.
- **Services** hold business rules and transactions. They know nothing about HTTP.
- **Repositories** hold the queries where a module has many of them (catalogue). Elsewhere services query through Prisma, always inside their own module.
- **Server Components** call services directly rather than calling our own API over HTTP.

## Folders

```
src/
  app/
    (storefront)/     Customer pages. Root layout 1
    admin/            Admin pages. Root layout 2
    api/              Route Handlers
  components/
    ui/               shadcn/ui primitives, shared by both surfaces
    shared/           Our own cross-surface components
    storefront/       Storefront only: layout/ home/ products/ motion/
    admin/            Admin only
  config/             Environment contract, site settings, navigation
  content/blog/       Blog posts, one file each, listed in index.js
  hooks/              Client hooks
  lib/                Small helpers safe in browser and server
  server/             Never reaches the browser
    auth/             Who is asking, and what they may do
    cache/            Cached reads for pages, and the refresh after a change
    db/               Connection and transactions
    errors/  http/  logging/
    integrations/     Outside services: email, Paystack, shipping
    security/         Attempt limits and private order links
    modules/<name>/   One folder per business domain
prisma/               Schema and migrations
scripts/              Seed, owner, scheduled job and image commands
tests/unit  tests/integration
```

Added when first needed, not before: `src/features/` if a screen outgrows `components/`.

This differs from a layout with top-level `models/`, `services/` and `validations/` folders. Those group files by kind, so one change to orders touches four folders and nothing stops coupling between domains. Here, everything about orders lives in one place.

## Module shape

```
src/server/modules/orders/
  index.js              Public API. The only file others may import
  staff.service.js …    Business rules, by who asks
  order.state.js        The only code that changes an order's status
  order.view.js         What customers and staff may see
  order.schema.js       Zod input schemas
```

ESLint fails the build of any code that:

- imports another module's private files
- uses the database from `app/`
- imports server code from components, hooks, `lib/` or `config/`

## API conventions

Wrap every handler in `createRouteHandler`.

```js
export const POST = createRouteHandler(async (request) => {
  const input = await parseJsonBody(request, createCouponSchema);
  return createCoupon(input);
});
```

Success is `{ "data": … }`. Failure is always:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [], "requestId": "…" } }
```

Throw the helpers in `src/server/errors/app-error.js` for expected failures. Anything else is logged and returned as a generic 500. Responses are `no-store` unless a handler sets otherwise.

## Decisions

### 1. Two root layouts

Dialogs and sheets render on `<body>`, outside any wrapper, so each surface sets its theme on its own `<html>`. It also keeps their code apart. Moving between the two is a full page load, and 404s need Next.js's `globalNotFound` option, which is still marked experimental.

### 2. Cache Components stay on

This is the current Next.js default. Pages are static unless they read request data, which must sit inside `<Suspense>`. Cache catalogue reads with `use cache` and tags. Never cache carts, sessions, orders, or the stock check at checkout.

### 3. PostgreSQL with Prisma

Orders, payments and stock need row locks, checks and unique rules that the database itself enforces; several are written in the migrations by hand (partial unique indexes, `CHECK`s, triggers that make histories unchangeable). `runInTransaction` can run its work again after a clash, so it must contain database work only: never a payment call or an email.

### 4. Money is integer minor units

Kobo for NGN, which is also Paystack's unit. `formatMoney` is the only place decimals appear.

### 5. The admin is closed by default

`src/proxy.js` turns away visitors with no session cookie, each admin page checks the session and permission, and every service checks the permission again. The layout only decides what to show. See [Accounts and permissions](AUTHENTICATION.md).

### 6. Content Security Policy without nonces

A nonce would force every page to render per request and lose static delivery. The cost is allowing inline scripts, so the policy is weaker against injected markup. Revisit for `/admin` and checkout. Each integration adds its exact hosts.

### 7. Migrations are applied by hand

The server never changes the schema when it starts. Run `npm run db:deploy` on each release. See [Deployment](DEPLOYMENT.md).

### 8. Products and categories are one module

`src/server/modules/catalogue` holds both, because a category must not be deleted while products use it and a product must not join a category that is being deleted. See [Catalogue](CATALOGUE.md) for the models, API, indexes and tests.

### 9. Catalogue pages are cached, lists are live

`src/server/cache/catalogue.js` holds the cached reads. The homepage, product pages and navigation are prebuilt, refresh within a minute, and refresh at once after a change made through the API. If the database is down they keep their last good copy for up to a day. Filtered lists, search and the cart ask the database every time.

- `npm run build` therefore needs a reachable database.
- The refresh reaches only the server that handled the change. With several servers, the others follow within a minute unless a shared cache handler is added.

### 10. The cart lives in the database

The browser holds only a secret cookie. A line has a variant and a quantity, never a price. See [Orders](ORDERS.md#cart).

### 11. Unknown addresses

Unknown products return status 404, because product pages set `ensureStatic = "navigation"`. Unknown categories and collections show the same "not here" screen, marked `noindex`, but with status 200: those pages read filters from the address, so Next.js has already started the response. A true 404 there would need a database check in front of every request.

### 12. View transitions run only when a product opens

While the browser takes its snapshot for a view transition, React ignores clicks. Transitions are therefore tied to one link type in `src/lib/transitions.js` and never run for filters.

### 13. Better Auth is an engine, not an API

It hashes passwords and keeps sessions; its own endpoints are not mounted. Permissions, one-time links and attempt limits are ours. The reasons are in [Accounts and permissions](AUTHENTICATION.md).

### 14. One function decides whether an order is paid

The customer's return, webhooks, the scheduled job and staff all end in `settle()`, which asks Paystack. See [Payments](PAYMENTS.md).

### 15. Messages leave through an outbox

A change saves its message in the same transaction and sending comes later. See [Shipping and notifications](SHIPPING.md#notifications).

### 16. A scheduled command instead of a queue

`npm run jobs:run` from cron does the background work. It needs no Redis and works on any host. See [Deployment](DEPLOYMENT.md#scheduled-job).

## Public pages and forms

- **Blog posts are code**: add a file in `src/content/blog` that exports `post` and `Body`, and list it in `index.js`. The page, sitemap and search data follow. `tests/unit/content.test.jsx` checks headings, photos and links.
- **The `inbox` module** keeps contact messages and the newsletter list. Both forms have an attempt limit and a hidden field that only programs fill in. The newsletter answers the same whether or not an address was there. Nothing sends a newsletter yet: staff download the list.
- **Legal pages** say “Draft” and stay out of search engines until `legalApproved` is true in `src/config/site.js`.
- **Search engines** get `robots.js`, `sitemap.js`, canonical addresses and JSON-LD through `json-ld.jsx`, all built from `siteConfig.url`.

## Rules for the critical workflows

- **Payment truth comes from Paystack's verify answer**, never the redirect or the webhook's text. Amount, currency, reference, email and mode must match.
- **Webhooks are checked, then recorded once**, then processed.
- **Order, payment, stock and refund status are separate fields**, changed only in `order.state.js`.
- **Every change to an order starts with `lockOrder()`**, then locks stock rows in ID order.
- **Order lines copy** name, SKU and prices. Orders copy the address and the delivery fee.
- **Every stock change writes a movement** in the same transaction.
- **External calls happen outside transactions**, with a stored state that a retry can resume from.

## Open decisions

| Decision                                  | Needed by                            |
| ----------------------------------------- | ------------------------------------ |
| Hosting, see DEPLOYMENT.md                | Launch                               |
| Email provider                            | For password resets and order emails |
| Delivery areas, prices and times          | Launch                               |
| Time to pay, stock hold and return window | Launch                               |
| Store currency, assumed NGN               | Before real products are entered     |
