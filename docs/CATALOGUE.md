# Catalogue

Products and categories: how they are stored, read and changed. Code: `src/server/modules/catalogue`.

## Set up

1. `npm run db:up` starts PostgreSQL with Docker, and `npm run db:deploy` creates the tables.
2. Copy `.env.example` to `.env.local` and set the variables below.
3. `npm run db:seed` adds 4 categories and 18 **invented** sample products. It never changes what is already there, and refuses a database that is not on your computer.

| Variable                | Needed | Purpose                                                                    |
| ----------------------- | ------ | -------------------------------------------------------------------------- |
| `DATABASE_URL`          | Yes    | PostgreSQL 14 or newer                                                     |
| `DATABASE_POOL_SIZE`    | No     | Connections per server, 10 by default. Use 1 to 3 on serverless hosts      |
| `CLOUDINARY_CLOUD_NAME` | No     | Allows product images from that Cloudinary account. Set it before building |

## Product

| Field                                                       | Notes                                                                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `name`, `slug`                                              | `slug` is the web address. Unique. Made from the name if not given                                        |
| `shortDescription`, `description`, `materials`              |                                                                                                           |
| `sku`                                                       | Optional. A SKU must be unique across all products and variants                                           |
| `brand`, `tags`, `stone`, `collection`                      | `stone` and `collection` accept only the values in `src/lib/catalogue.js` and `src/config/collections.js` |
| `categoryId`                                                | Required                                                                                                  |
| `status`                                                    | `draft` (default), `published` or `archived`. Only `published` is ever public                             |
| `featured`                                                  | Listed first, and shown under "Popular products"                                                          |
| `price`, `salePrice`, `costPrice`                           | Whole kobo: ₦1,500 is `150000`. `costPrice` is never public                                               |
| `images`                                                    | In display order: `url`, `alt`, `publicId`, `isMain`, `pale`. Files are never in the database             |
| `variants`                                                  | At least one. See below                                                                                   |
| `weightGrams`, `dimensionsMm`, `seoTitle`, `seoDescription` | Optional                                                                                                  |

A **variant** has `sku` (required), `attributes` such as `[{ "name": "Size", "value": "52" }]`, optional `price` and `salePrice` that replace the product's, `stockQuantity` (opening stock, for a new variant only) and `active`. A variant with its own `price` does not inherit the product's `salePrice`. A product sold in one form has one variant without attributes.

`lowestPrice`, `onSale`, `nameKey` and the search words are worked out on every save. Never write them directly.

**Images:** a file in `public/images`, or the Cloudinary account named above. Uploading is not built yet: it needs Cloudinary keys and a signed upload route.

## Stock

Customers see "In stock", "Only 3 left" (5 or fewer) or "Sold out". Public answers carry `available`, which stops at 10, the most one cart line can hold, so the full stock count stays private. A cart sets nothing aside; see [Inventory](INVENTORY.md).

## Category

`name`, `slug` (unique), `description`, `image`, `parentId`, `active`, `displayOrder`, `seoTitle`, `seoDescription`. Up to 3 levels. Making a category inactive hides its subcategories and all their products.

A category cannot be deleted while any product (archived ones included) or subcategory uses it. The API answers 409 and nothing is lost.

## API

| Request                                      | Who    | Result                                                   |
| -------------------------------------------- | ------ | -------------------------------------------------------- |
| `GET /api/products`                          | Public | Published products. Filters below                        |
| `GET /api/products/:id`                      | Public | One published product                                    |
| `POST /api/products`                         | Staff  | Creates. Needs `name`, `categoryId`, `price`, `variants` |
| `PATCH /api/products/:id`                    | Staff  | Changes the fields sent. Lists are replaced whole        |
| `DELETE /api/products/:id`                   | Staff  | Archives. Undo with `PATCH { "status": "published" }`    |
| `GET /api/categories`, `/api/categories/:id` | Public | Active categories with product counts                    |
| `POST`, `PATCH`, `DELETE /api/categories…`   | Staff  | As for products, except that deleting is final           |
| `GET /api/admin/products`, `…/:id`           | Staff  | Every status, with stock and cost. Also accepts `status` |
| `GET /api/admin/categories`                  | Staff  | Inactive ones too                                        |

When changing `variants`, send each existing `id`, or saved carts will lose it. Send the `version` you last read to get a 409 instead of overwriting someone else's change.

### Staff access

Staff requests use the session cookie from signing in. Reading needs `products.read`; creating, changing and archiving need `products.create`, `products.update` and `products.delete`; stock changes only in the [inventory](INVENTORY.md); categories need `categories.manage`. See [Accounts and permissions](AUTHENTICATION.md).

### Search, filters and sorting

| Parameter              | Values                                                                      |
| ---------------------- | --------------------------------------------------------------------------- |
| `q`                    | Words from the name, descriptions, materials, tags, SKU or category name    |
| `category`             | Slug. Includes subcategories                                                |
| `collection`, `tag`    | Slug                                                                        |
| `stone`                | `pink`, `green`, `blue`, `black`, `clear`, `none`                           |
| `minPrice`, `maxPrice` | Kobo, compared with the lowest price a customer can pay                     |
| `availability`         | `in-stock` or `sold-out`                                                    |
| `featured`, `sale`     | `true` or `false`                                                           |
| `sort`                 | `featured` (default), `newest`, `oldest`, `price-asc`, `price-desc`, `name` |
| `page`, `pageSize`     | From 1. Up to 60 per page, 24 by default                                    |
| `ids`                  | Up to 50 IDs separated by commas. Used by the cart                          |

All of them combine. An unknown name or bad value answers 422 rather than being ignored.

Search matches the beginning of words, and every word must match: `turq` finds turquoise. It does not forgive spelling mistakes or rank by relevance. PostgreSQL's trigram and full-text search can do more, if the catalogue grows to thousands.

The shop's own address uses shorter names, with prices in naira: `/shop?stone=green&stock=1&sale=1&min=50000&max=200000&sort=price-asc&page=2`.

### Answers

```json
{
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "pageSize": 24,
      "total": 18,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPreviousPage": false
    }
  }
}
```

Errors use the format in [Architecture](ARCHITECTURE.md#api-conventions).

| Status | When                                                      |
| ------ | --------------------------------------------------------- |
| 401    | Not signed in                                             |
| 404    | No such product or category, or it is not public          |
| 409    | Slug or SKU in use, category in use, or an old `version`  |
| 422    | Invalid input, ID or category. `details` names each field |
| 503    | The database cannot be reached                            |

## Indexes

They are in `prisma/schema.prisma`, beside each model: unique slugs and SKUs, one per sort order (featured, newest, price, name), the same by category and collection, and one for search.

## In the admin

`/admin/products` changes name, short description, category, prices, featured and status. `/admin/categories` does everything. **Adding a product, and editing its photographs, variants and long text, works through the API only.**

## Test it

```bash
npm run db:up
npm run check              # rules, prices, stock wording, cart
npm run test:integration   # the API against a separate database, u3_commerce_test
```

To try a change by hand, sign in at `/admin/login`, open the browser console on that page and run:

```js
await fetch("/api/products/PRODUCT_ID", {
  method: "PATCH",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ featured: true }),
}).then((response) => response.json());
```
