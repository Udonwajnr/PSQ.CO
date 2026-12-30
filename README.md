# U3 Commerce

Fashion and jewellery e-commerce platform by U3DEVLABS: a customer storefront, an admin dashboard and the backend behind them, in one Next.js application.

**Status: built, not open yet.** Customers can browse, read the blog, buy, pay through Paystack, follow their parcel and write to the store. Staff run orders, stock, parcels, returns, messages and sales reports from the admin. `npm run launch:check` lists what is still missing: live payment keys, an email provider, real delivery prices, approved legal texts and real products (all samples now). See [Deployment](docs/DEPLOYMENT.md).

## What it looks like

![The PSQ.CO homepage: a large worn-ink wordmark above a photograph of a woman wearing silver rings](docs/screenshots/store-home.webp)

| Shop                                                                         | Product                                                                                |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![Shop page with colour and price filters](docs/screenshots/store-shop.webp) | ![Product page of an engraved silver cuff](docs/screenshots/store-product.webp)        |
| **Blog**                                                                     | **Admin, with invented test orders**                                                   |
| ![Blog page with three posts](docs/screenshots/store-blog.webp)              | ![Admin overview with revenue, orders and stock](docs/screenshots/admin-overview.webp) |

<p>
  <img src="docs/screenshots/store-home-phone.webp" width="32%" alt="Homepage on a phone">
  <img src="docs/screenshots/store-product-phone.webp" width="32%" alt="Product page on a phone">
  <img src="docs/screenshots/store-post-phone.webp" width="32%" alt="Blog post on a phone">
</p>

More in [docs/screenshots](docs/screenshots). Products, prices and copy are samples.

## Run it locally

You need Node 22 or newer and Docker.

```bash
npm install
cp .env.example .env.local   # then set AUTH_SECRET as the file explains
npm run db:up         # PostgreSQL in Docker, port 5435
npm run db:deploy     # create the tables
npm run db:seed    # sample products, invented for development
npm run owner:create  # the first admin account
npm run dev        # http://localhost:3000
```

| URL                 | What it is                                      |
| ------------------- | ----------------------------------------------- |
| `/`                 | Storefront                                      |
| `/admin`            | Admin. Needs a staff account                    |
| `/design-system`    | Token and component reference. Development only |
| `/api/health/live`  | The process is running                          |
| `/api/health/ready` | The database is reachable                       |

## Commands

| Command                    | Purpose                                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| `npm run check`            | Lint, formatting and unit tests                                          |
| `npm run test:integration` | Database tests. Needs `npm run db:up`                                    |
| `npm run build`            | Production build. Needs the database, and downloads the font from Google |
| `npm run db:seed`          | Add the sample products to a local database                              |
| `npm run db:deploy`        | Apply new migrations. Run on each deploy                                 |
| `npm run db:migrate`       | Create a migration after changing `prisma/schema.prisma`                 |
| `npm run jobs:run`         | Finish payments, holds and emails. Schedule it every 5 minutes           |
| `npm run jobs:watch`       | The same every minute, for development                                   |
| `npm run launch:check`     | List what still stands between the store and its first real customer     |
| `npm run db:cleanup`       | Delete expired sessions, links and counters                              |
| `npm run owner:create`     | Create the store's one owner. Asks for the details                       |
| `npm start`                | Serve the production build                                               |
| `npm run images`           | Convert new photos in `public/images` to WebP                            |
| `npm run format`           | Format the code                                                          |
| `npm run db:down`          | Stop PostgreSQL and keep its data                                        |

## Environment variables

`.env.example` lists them all and `src/config/env.js` validates them. The server refuses to start if one is missing or malformed. Only `NEXT_PUBLIC_` variables reach the browser, so never put a secret in one. `NEXT_PUBLIC_SITE_URL` is fixed at build time.

## Read next

- [Architecture](docs/ARCHITECTURE.md): structure, rules and decisions
- [Catalogue](docs/CATALOGUE.md): products, categories, stock, the API and search
- [Accounts and permissions](docs/AUTHENTICATION.md): sign-in, sessions, roles, email and owner set-up
- [Cart, checkout and orders](docs/ORDERS.md): lifecycle, access, returns and staff problems
- [Payments](docs/PAYMENTS.md): Paystack set-up, webhooks, test checks and going live
- [Inventory](docs/INVENTORY.md): stock figures, history and reservations
- [Shipping and notifications](docs/SHIPPING.md): parcels, delivery prices, couriers and emails
- [Analytics](docs/ANALYTICS.md): what each figure means
- [Deployment](docs/DEPLOYMENT.md): choosing a host, releases, the scheduled job, backups and opening
- [Design system](docs/DESIGN_SYSTEM.md): tokens, type, layout and motion
- [Image assets](docs/ASSETS.md): photography still to be supplied
